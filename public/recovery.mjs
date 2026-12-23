const DB='gyobook-recovery-v1', STORE='drafts', LIMIT=128*1024*1024;
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
async function db(){let r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:'id'});return req(r)}
async function txn(mode,work){const d=await db();try{return await new Promise((ok,no)=>{const t=d.transaction(STORE,mode);let value;const r=work(t.objectStore(STORE));r.onsuccess=()=>value=r.result;t.oncomplete=()=>ok(value);t.onerror=()=>no(t.error);t.onabort=()=>no(t.error||Error('Recovery transaction aborted'))})}finally{d.close()}}
export const recoveryList=()=>txn('readonly',s=>s.getAll());
export const deleteDraft=id=>txn('readwrite',s=>s.delete(id));
export const putDraft=r=>txn('readwrite',s=>s.put(r));
export async function digest(bytes){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('')}
export async function makeRecovery(host){
 const id=crypto.randomUUID(), lock='gyobook-recovery-'+id;
 if(!navigator.locks)throw Error('Browser session locks unavailable');
 let acquired;const ready=new Promise(r=>acquired=r);navigator.locks.request(lock,()=>{acquired();return new Promise(()=>{})});await ready;
 let timer,queue=Promise.resolve(),generation=0,lastSignature='',source=null,hasDraft=false;
 const schedule=()=>{clearTimeout(timer);const g=generation;timer=setTimeout(()=>capture(g),750)};
 const error=e=>host.warn('자동 복구 저장 실패: '+e.message);
 async function capture(g=generation,downloadRequested=false){
  let snap=host.snapshot(downloadRequested);if(!snap||(!snap.dirty&&!downloadRequested))return;
  if(snap.bytes.byteLength>LIMIT){error(Error('128 MB 초과. 수동으로 저장하세요.'));return}
  const record={id,version:1,name:snap.name,page:snap.page,bytes:snap.bytes,pending:snap.pending??null,source,when:Date.now(),downloadRequested};
  const signature=JSON.stringify([await digest(snap.bytes),record.pending,record.name,record.page,downloadRequested]);
  if(g!==generation)return;
  queue=queue.catch(()=>{}).then(async()=>{if(g!==generation||signature===lastSignature)return;await putDraft(record);lastSignature=signature;hasDraft=true;host.state?.('자동 복구 저장됨')});try{await queue}catch(e){error(e)}
 }
 async function reset(next=null){generation++;clearTimeout(timer);await queue.catch(()=>{});try{if(hasDraft)await deleteDraft(id)}catch(e){error(e)};source=next;lastSignature='';hasDraft=false}
 async function orphans(){let active=new Set((await navigator.locks.query()).held.map(x=>x.name));return (await recoveryList()).filter(r=>r.id!==id&&!active.has('gyobook-recovery-'+r.id)).sort((a,b)=>b.when-a.when)}
 async function claim(r,action){
  if(r.id===id)return false;
  return navigator.locks.request('gyobook-recovery-'+r.id,{ifAvailable:true},async lock=>{
   if(!lock){host.warn('다른 창에서 사용 중인 복구 사본입니다.');return false}
   const fresh=(await recoveryList()).find(x=>indexedDB.cmp(x.id,r.id)===0);
   if(!fresh||!Object.is(fresh.when,r.when)){host.warn('복구 사본이 변경되었습니다. 목록을 다시 열어 주세요.');return false}
   return action(fresh);
  });
 }
 async function restore(r){return claim(r,async fresh=>{
  // Retain the orphan and current manuscript on any validation or restore failure.
  if(!await host.restore(fresh))return false;
  await reset(fresh.source??null);await capture();if(hasDraft)await deleteDraft(fresh.id);return hasDraft;
 })}
 async function discard(r){return claim(r,async fresh=>{await deleteDraft(fresh.id);return true})}
 async function downloaded(){clearTimeout(timer);await capture(generation,true)}
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')capture()});setInterval(()=>capture(),5000);
 async function clearPending(){if(!host.snapshot())await reset(source);else schedule()}
 return {schedule,capture,reset,orphans,restore,downloaded,clearPending,discard};
}

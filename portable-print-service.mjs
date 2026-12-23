import {randomUUID} from 'node:crypto';import path from 'node:path';import {executeExport,publishPdfNoReplace,portableCapabilities} from './export-transaction.mjs';
const legalEdition=new Set(['ordinary','student','teacher','key']),legalWrap=new Set(['auto','keep','adaptive']);
export class PortablePrintService {
 constructor({root,env={},limit=2,expireMs=600000,tempBase=undefined}){this.root=root;this.tempBase=tempBase;this.env=env;this.jobs=new Map();this.limit=limit;this.expireMs=expireMs}
 capabilities(){return portableCapabilities({...process.env,...this.env})}
 start(owner,raw,{proof=false}={}){
  if(this.jobs.size>=this.limit)throw Error('다른 PDF 작업을 닫아 주세요.');if(!raw||!legalEdition.has(raw.edition)||!legalWrap.has(raw.wrap)||!raw.options||typeof raw.options!=='object')throw Error('Invalid print request');
  if(!(raw.gyo instanceof Uint8Array)&&!(raw.gyo instanceof ArrayBuffer))throw Error('Invalid GYO input');if(raw.gyo.byteLength<10||raw.gyo.byteLength>48e6)throw Error('Invalid GYO input');let bytes=Buffer.from(raw.gyo);if(JSON.stringify(raw.options).length>8192)throw Error('Print options too large');
  if(proof&&(raw.options.password||raw.options.restrict_copy||raw.options.restrict_print||raw.options.distribution||raw.options.mode&&raw.options.mode!=='live'))throw Error('미리보기는 배포 보안을 적용하기 전에 생성하세요.');
  const job={gyo:bytes.toString('base64'),edition:raw.edition,wrap:raw.wrap,options:structuredClone(raw.options),preflight:false};
  for(let k of ['profile','font'])if(raw[k]!=null){if(!(raw[k] instanceof Uint8Array)&&!(raw[k] instanceof ArrayBuffer))throw Error('Invalid attached print asset');if(raw[k].byteLength>(k==='profile'?16:20)*1024*1024)throw Error('Invalid attached print asset');let b=Buffer.from(raw[k]);if(b.length>(k==='profile'?16:20)*1024*1024)throw Error('Invalid attached print asset');job[k]=b.toString('base64')}
  if(raw.fontExt)job.fontExt=String(raw.fontExt);
  let id=randomUUID(),controller=new AbortController(),entry={owner,controller,status:'running',result:null,proof,timer:null};this.jobs.set(id,entry);
  entry.promise=executeExport({worker:path.join(this.root,'export-worker.mjs'),request:{route:'print',job,headers:{}},signal:controller.signal,env:this.env,tempBase:this.tempBase}).then(result=>{if(controller.signal.aborted)throw new DOMException('Cancelled','AbortError');entry.result=result;entry.status='ready';return {id,status:'ready',bytes:result.bytes.length,sha256:result.sha256}},e=>{entry.status='failed';entry.error=e.message;throw e}).finally(()=>{if(this.jobs.get(id)===entry){entry.timer=setTimeout(()=>this.dispose(owner,id),this.expireMs);entry.timer.unref?.()}});entry.promise.catch(()=>{});return id
 }
 get(owner,id){let e=this.jobs.get(id);if(!e||e.owner!==owner)throw Error('Unknown print job');return e}
 wait(owner,id){return this.get(owner,id).promise}
 cancel(owner,id){let e=this.get(owner,id);if(e.status==='running')e.controller.abort();return true}
 async save(owner,id,destination){let e=this.get(owner,id);await e.promise;if(e.proof)throw Error('Preview jobs cannot be published');return await publishPdfNoReplace(destination,e.result.bytes,{signal:e.controller.signal,env:{...process.env,...this.env}})}
 async page(owner,id,page,first=true){let e=this.get(owner,id);if(!e.proof)throw Error('Create a separate unencrypted proof job');await e.promise;if(!Number.isInteger(page)||page<0||page>2000)throw Error('Invalid proof page');let r=await executeExport({worker:path.join(this.root,'proof-worker.mjs'),request:{pdf:e.result.bytes.toString('base64'),page,first,preflight:true},signal:e.controller.signal,env:this.env,tempBase:this.tempBase,maxBytes:72e6});return r.report}
 dispose(owner,id){let e=this.get(owner,id);e.controller.abort();clearTimeout(e.timer);e.result=null;this.jobs.delete(id)}
 disposeOwner(owner){for(let [id,e] of this.jobs)if(e.owner===owner)this.dispose(owner,id)}
}
export function registerPrintIPC({ipcMain,dialog,window,service,allowedURL}){
 const ownerId=window.webContents.id;const guard=e=>{if(e.sender.id!==ownerId||!e.senderFrame||!allowedURL(e.senderFrame.url)||e.senderFrame!==e.sender.mainFrame)throw Error('Untrusted print IPC sender');return e.sender.id};
 const handlers={
  'gyobook:print-capabilities':e=>{guard(e);let c=service.capabilities();return {available:c.ok,engine:'Chromium/Playwright + PyMuPDF',platform:c.platform}},
  'gyobook:print-start':(e,p)=>service.start(guard(e),p.request,{proof:p.proof===true}),
  'gyobook:print-wait':(e,id)=>service.wait(guard(e),id),
  'gyobook:print-cancel':(e,id)=>service.cancel(guard(e),id),
  'gyobook:print-page':(e,id,index,first)=>service.page(guard(e),id,index,first),
  'gyobook:print-dispose':(e,id)=>service.dispose(guard(e),id),
  'gyobook:print-save':async(e,id,suggested)=>{let owner=guard(e);service.get(owner,id);const name=String(suggested||'교재공방').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').slice(0,120);let r=await dialog.showSaveDialog(window,{defaultPath:name.replace(/\.pdf$/i,'')+'.pdf',filters:[{name:'PDF',extensions:['pdf']}]});if(r.canceled||!r.filePath)return {saved:false};await service.save(owner,id,r.filePath);return {saved:true}}
 };
 for(let [name,handler] of Object.entries(handlers))ipcMain.handle(name,handler);
 const dispose=()=>{service.disposeOwner(ownerId);for(let name of Object.keys(handlers))ipcMain.removeHandler(name)};window.once('closed',dispose);return dispose
}

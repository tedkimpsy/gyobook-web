import {classifyExport} from './export-policy.mjs';
import {openGyo,serializeGyo} from './gyo.mjs';
import {exportReferenceTemplate as exportPagePack,importReferenceTemplate as importPagePack} from './reference-core.mjs';
const assert=(v,s)=>{if(!v)throw Error(s)};
const label=(s,n)=>{s=String(s??'').trim().normalize('NFC');assert(s.length>0&&s.length<=n&&!/[\x00-\x1f\x7f]/.test(s),'이름 또는 분류가 올바르지 않습니다.');return s};
const clone=x=>structuredClone(x);
export function nativeName(s){s=String(s??'');assert(s.length>=1&&s.length<=56&&s.trim()===s&&!/[<>:"/\\|?*\x00-\x1f\x7f]/.test(s)&&!s.endsWith('.')&&!/^(?:CON|PRN|AUX|NUL|CONIN\$|CONOUT\$|(?:COM|LPT)[0-9¹²³])(?:\.|$)/i.test(s),'원본 교재공방 서식 이름 규칙');return s}

const bytes=x=>x instanceof Uint8Array?x:new Uint8Array(x);
const MAX=48e6,previewMax=2e6;
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const sha=async b=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',b)));
function ensureSafe(doc){ // Never persist a student/teacher-answer-bearing document as a generic personal template.
 assert(!classifyExport(doc).restricted,"시험지·정답·교사용 자료 서식 저장을 지원하지 않습니다.");let keys=doc.meta.keyMap;
 assert(!['GYO_EXAM','GYO_EXAM_START','GYO_QANSWER','GYO_TEACHER_PAGE','GYO_ANSWERS','GYO_QORD'].some(k=>keys.has(k)),'시험지와 정답 포함 문서는 일반 사용자 서식으로 저장할 수 없습니다.');
 assert(!doc.items.some(e=>e.idx>=610&&e.idx<=615),'정답 역할을 가진 개체가 포함된 문서입니다.')
}
function ensurePreview(p){if(p==null)return null;p=bytes(p);assert(p.byteLength>=8&&p.byteLength<=previewMax&&p[0]===137&&p[1]===80&&p[2]===78&&p[3]===71&&p[4]===13&&p[5]===10&&p[6]===26&&p[7]===10,'미리보기는 2MB 이하 PNG여야 합니다.');return p}
function pack(doc,pages){ensureSafe(doc);let d=exportPagePack(doc,pages).doc;assert(d.items.length>0,'빈 문서는 서식으로 저장할 수 없습니다.');let b=serializeGyo(d);assert(b.byteLength<=MAX,'서식 파일 한도');let reopened=openGyo(b);ensureSafe(reopened);return {doc:reopened,gyo:b}}
export class TemplateLibrary{
 constructor(adapter,{now=()=>new Date().toISOString(),id=()=>crypto.randomUUID()}={}){this.db=adapter;this.now=now;this.id=id}
 async list({category='',query=''}={}){let v=await this.db.all(),q=query.toLocaleLowerCase();return v.filter(r=>(!category||r.category===category)&&(!q||[r.name,r.category].some(x=>x.toLocaleLowerCase().includes(q)))).sort((a,b)=>b.updated.localeCompare(a.updated)).map(({gyo,...x})=>clone(x))}
 async get(id){let r=await this.db.get(id);assert(r,'서식이 없습니다.');assert(await sha(bytes(r.gyo))===r.sha256,'사용자 서식 무결성 오류');ensureSafe(openGyo(bytes(r.gyo)));return clone(r)}
 async save(doc,pages,{name,category,preview=null}={}){let p=pack(doc,pages);assert((await this.db.all()).length<96,'내 서식은 96개까지 저장할 수 있습니다.');let id=this.id(),t=this.now(),r={id,name:nativeName(name),category:label(category||'내 서식',40),preview:ensurePreview(preview),created:t,updated:t,pageCount:p.doc.pages,gyo:p.gyo,sha256:await sha(p.gyo),revision:1};assert(!(await this.db.get(id)),'서식 ID 충돌');await this.db.put(r,0);return this.get(id)}
 async update(id,{name,category,doc,pages,preview,expectedRevision}={}){let r=await this.get(id);assert(Number.isInteger(expectedRevision)&&r.revision===expectedRevision,'다른 곳에서 서식이 변경됐습니다. 다시 열어 주세요.');if(name!==undefined)r.name=nativeName(name);if(category!==undefined)r.category=label(category,40);if(doc!==undefined){let p=pack(doc,pages);r.gyo=p.gyo;r.pageCount=p.doc.pages;r.sha256=await sha(p.gyo);r.preview=null}if(preview!==undefined)r.preview=ensurePreview(preview);r.revision++;r.updated=this.now();await this.db.put(r,expectedRevision);return this.get(id)}
 async remove(id,{confirmed=false,expectedRevision}={}){let r=await this.get(id);assert(confirmed===true,'삭제 확인이 필요합니다.');assert(r.revision===expectedRevision,'변경된 서식입니다. 다시 확인해 주세요.');await this.db.remove(id,expectedRevision)}
 async insert(dest,id,afterPage){let r=await this.get(id),src=openGyo(bytes(r.gyo));ensureSafe(dest);return openGyo(serializeGyo(importPagePack(dest,src,afterPage,{nativeImport:true}).doc))}
 async open(id){return openGyo(bytes((await this.get(id)).gyo))}
 async exportNative(id){let r=await this.get(id);assert(r.pageCount===1,'Windows .gyot 원본은 한 쪽만 지원합니다.');return{name:nativeName(r.name)+'.gyot',bytes:r.gyo}}
 async importNative(name,b,category='내 서식',preview=null){assert(name.endsWith('.gyot'),'원본 .gyot 파일을 선택하세요.');let n=nativeName(name.slice(0,-5)),d=openGyo(bytes(b));ensureSafe(d);assert(d.pages===1&&d.items.length,'Windows 원본 서식은 한 쪽만 지원합니다.');return this.save(d,[0],{name:n,category,preview})}
 async exportPack(id){let r=await this.get(id);return{name:r.name+'.gyo',bytes:r.gyo}}

}
export class MemoryAdapter{
 map=new Map;async all(){return clone([...this.map.values()])}async get(id){return clone(this.map.get(id))}
 async put(r,rev){assert((this.map.get(r.id)?.revision??0)===rev,'Revision conflict');assert(rev!==0||this.map.size<96,'서식 개수 한도');this.map.set(r.id,clone(r))}
 async remove(id,rev){assert(this.map.get(id)?.revision===rev,'Revision conflict');this.map.delete(id)}
}
export class IndexedDbAdapter{
 constructor(name='gyobook-user-templates-v1'){this.ready=new Promise((resolve,reject)=>{let r=indexedDB.open(name,1);r.onupgradeneeded=()=>r.result.createObjectStore('templates',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
 async tx(mode,fn){let db=await this.ready;return new Promise((resolve,reject)=>{let t=db.transaction('templates',mode),store=t.objectStore('templates'),value;let fail=e=>{try{t.abort()}catch{}reject(e)};t.oncomplete=()=>resolve(value);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error??Error('서식 저장 취소'));try{fn(store,x=>value=x,fail)}catch(e){fail(e)}})}
 all(){return this.tx('readonly',(s,set)=>{s.getAll().onsuccess=e=>set(e.target.result)})}
 get(id){return this.tx('readonly',(s,set)=>{s.get(id).onsuccess=e=>set(e.target.result)})}
 put(r,rev){return this.tx('readwrite',(s,set,fail)=>{s.get(r.id).onsuccess=e=>{if((e.target.result?.revision??0)!==rev)return fail(Error('Revision conflict'));if(rev===0){s.count().onsuccess=x=>{if(x.target.result>=96)return fail(Error('서식 개수 한도'));s.put(r);set(true)}}else{s.put(r);set(true)}}})}
 remove(id,rev){return this.tx('readwrite',(s,set,fail)=>{s.get(id).onsuccess=e=>{if(e.target.result?.revision!==rev)return fail(Error('Revision conflict'));s.delete(id);set(true)}})}
}

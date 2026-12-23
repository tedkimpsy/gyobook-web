import {openGyo,serializeGyo,layout,makeItem,itemMeta,blank,remapIndexedRecord} from './gyo.mjs';
import {project,questionTemplate} from './exam.mjs';
import {classifyExport} from './export-policy.mjs';
import {hasInterleaves,mixedParts,isExamOrdinaryPage,changeOrdinaryPolicy,insertOrdinaryAfter,assembleExam} from './exam-interleaves.mjs';
export {isExamOrdinaryPage};
export function mixedExamParts(d){const opts=examOptions(d);return hasInterleaves(d,opts.start)?mixedParts(d,opts,plainPrefix):null}
export function insertExamInstruction(d,page,teacher,text,measure){examShadow(d,{draft:true});const n=insertOrdinaryAfter(d,page,teacher,text,measure);examShadow(n,{draft:true});return n}
const fail=m=>{throw Error(m)};
export function examOptions(d){let r=d.meta.keyMap.get('GYO_EXAM')?.[0]?.trim(),m=r?.match(/^GYO_EXAM\s+([12])\s+("(?:\\.|[^"\\])*")\s+("(?:\\.|[^"\\])*")$/);if(!m)fail('지원하지 않는 시험지 서식입니다.');let start=singleInt(d,'GYO_EXAM_START',1,d.pages-1,0),placement=singleInt(d,'GYO_ANSWERS',0,2,0);return {columns:+m[1],title:JSON.parse(m[2]),metadata:JSON.parse(m[3]),start,placement}}
function singleInt(d,k,lo,hi,def){let rows=d.meta.keyMap.get(k)??[];if(!rows.length)return def;if(rows.length!==1||!new RegExp('^'+k+' [0-9]+$').test(rows[0].trim()))fail('시험지 설정 형식 오류');let n=Number(rows[0].trim().split(' ')[1]);if(!Number.isInteger(n)||n<lo||n>hi)fail('시험지 설정 범위 오류');return n}
const ordinaryLayout='19 19 25 25 4 8 1',examLayout=c=>'14 14 30.5 22 6 8 '+c;
const plainPrefix=e=>e.kind===0&&e.type===0&&e.group===0&&[0,-3].includes(e.idx)&&(!e.data||/^webflow:v1:[a-f0-9-]{36}$/i.test(e.data)||/^heading:h[1-4]$/.test(e.data)||e.data==='flow:page'||e.data==='flow:click')&&Number.isFinite(e.x+e.y+e.w+e.h)&&e.x>=0&&e.y>=0&&e.w>0&&e.h>=0&&e.x+e.w<=210.001&&e.y+e.h<=297.001&&!/[\uE001-\uF8FF]/.test(e.text);
export function ordinaryExamPrefix(d){
 if(!d||d.images.length||classifyExport(d).restricted||d.pages<1||d.pages>=2000||!d.items.length||d.items.some(e=>!plainPrefix(e))||d.meta.rows.some(r=>!['GYO_LAYOUT','GYO_FOLIO'].includes(r.k)))return false;
 let layouts=d.meta.keyMap.get('GYO_LAYOUT')??[],folios=d.meta.keyMap.get('GYO_FOLIO')??[];return layouts.length<=1&&(!layouts.length||layouts[0].trim()==='GYO_LAYOUT '+ordinaryLayout)&&folios.length<=1&&(!folios.length||/^GYO_FOLIO [01]$/.test(folios[0].trim()))
}
export function splitExam(d){
 let opts=examOptions(d),start=opts.start,extra=start>0||d.meta.keyMap.has('GYO_ANSWERS')||d.meta.keyMap.has('GYO_TEACHER_PAGE');if(!extra)return {opts,prefix:[],teacherPages:new Map(),suffix:d,extra:false,folio:d.meta.keyMap.get('GYO_FOLIO')?.[0]?.trim()==='GYO_FOLIO 1'};
 if(d.images.length||d.meta.rows.some(r=>!['GYO_FOLIO','GYO_LAYOUT','GYO_EXAM_START','GYO_EXAM','GYO_TEACHER_PAGE','GYO_ANSWERS','GYO_BLOCK','GYO_QANSWER'].includes(r.k)))fail('일반 쪽과 시험지 혼합 구조를 확인하세요.');
 for(let k of ['GYO_EXAM','GYO_FOLIO','GYO_LAYOUT'])if((d.meta.keyMap.get(k)?.length??0)>1)fail('중복 시험지 설정');
 let expected='GYO_LAYOUT '+(start?ordinaryLayout:examLayout(opts.columns)),l=d.meta.keyMap.get('GYO_LAYOUT')?.[0]?.trim();if(l!==expected&&!(start&&!l))fail('일반 쪽과 시험지의 페이지 설정을 확인하세요.');
 let folio=d.meta.keyMap.get('GYO_FOLIO')?.[0]?.trim();if(folio&&!/^GYO_FOLIO [01]$/.test(folio))fail('쪽 번호 설정 오류');
 let teacherPages=new Map();for(let r of d.meta.keyMap.get('GYO_TEACHER_PAGE')??[]){let m=r.trim().match(/^GYO_TEACHER_PAGE (\d+) ([01])$/),pg=Number(m?.[1]);if(!m||pg>=start||teacherPages.has(pg))fail('교사용 전용 쪽은 시험지 앞의 일반 쪽에서만 지원합니다.');teacherPages.set(pg,m[2]==='1')}
 let prefix=[],suffix=blank(),map=new Map();suffix.pages=d.pages-start;suffix.tail='\nGYO_FOLIO 1\nGYO_EXAM '+opts.columns+' '+JSON.stringify(opts.title)+' '+JSON.stringify(opts.metadata)+'\nGYO_LAYOUT '+examLayout(opts.columns)+'\n';
 for(let [i,e] of d.items.entries()){if(e.page<start){if(!plainPrefix(e))fail('시험지 앞 일반 쪽은 일반 텍스트만 지원합니다.');prefix.push(e)}else{map.set(i,suffix.items.length);suffix.items.push(makeItem({...e,page:e.page-start,raw:undefined,original:undefined}))}}
 if(start){let ordinary=blank();ordinary.pages=start;ordinary.items=prefix;if(classifyExport(ordinary).restricted)fail('일반 앞쪽에 구분되지 않은 기존 답안 또는 문항이 있습니다.');}
 for(let r of d.meta.rows)if(['GYO_BLOCK','GYO_QANSWER'].includes(r.k)){if(!map.has(r.id))fail('시험지 밖 문항 또는 정답 메타데이터');suffix.tail+=remapIndexedRecord(r.line,map.get(r.id)).trim()+'\n'}
 return {opts,prefix,teacherPages,suffix:openGyo(serializeGyo(suffix)),extra:true,folio:folio==='GYO_FOLIO 1'}
}
export function combineExam(prefix,suffix,start,teacherPages=new Map(),placement=0,folio=true){
 let opts=examOptions(suffix),out=blank();out.pages=start+suffix.pages;out.items=[...prefix.map(e=>makeItem({...e})),...suffix.items.map(e=>makeItem({...e,page:e.page+start,raw:undefined,original:undefined}))];
 out.tail='\n'+(folio?'GYO_FOLIO 1\n':'')+'GYO_EXAM '+opts.columns+' '+JSON.stringify(opts.title)+' '+JSON.stringify(opts.metadata)+'\nGYO_LAYOUT '+(start?ordinaryLayout:examLayout(opts.columns))+'\n';
 if(start)out.tail+='GYO_EXAM_START '+start+'\n';if(placement)out.tail+='GYO_ANSWERS '+placement+'\n';
 for(let [pg,only] of [...teacherPages].sort((a,b)=>a[0]-b[0]))out.tail+='GYO_TEACHER_PAGE '+pg+' '+Number(only)+'\n';
 for(let row of suffix.meta.rows)if(['GYO_BLOCK','GYO_QANSWER'].includes(row.k))out.tail+=remapIndexedRecord(row.line,row.id+prefix.length).trim()+'\n';
 return openGyo(serializeGyo(out))
}
export function appendExamSection(prefix,source){if(!ordinaryExamPrefix(prefix))fail('일반 텍스트로 구성된 A4 1단 문서 뒤에 시험지를 추가할 수 있습니다.');return combineExam(prefix.items,source,prefix.pages,new Map(),0,prefix.meta.keyMap.get('GYO_FOLIO')?.[0]?.trim()==='GYO_FOLIO 1')}
export function updateExamPolicy(d,{placement=0,page=null,teacher=false}={}){let m=mixedExamParts(d);if(m){let n=changeOrdinaryPolicy(d,m.opts,placement,page,teacher);examShadow(n,{draft:true});return n}let b=splitExam(d);if(![0,1,2].includes(placement))fail('정답 배치 범위 오류');if(page!==null){if(!Number.isInteger(page)||page<0||page>=b.opts.start)fail('일반 쪽을 선택하세요.');b.teacherPages.set(page,!!teacher)}return combineExam(b.prefix,b.suffix,b.opts.start,b.teacherPages,placement,b.folio)}
export function modeOf(d,i){let r=itemMeta(d,i,'GYO_QANSWER');return r?Number(r.trim().split(/\s+/)[2]):0}
export function teacher(e){return e.idx>=611&&e.idx<=615&&e.data==='textbook:block:1'}
export function setGroupMode(d,index,mode){if(![0,1,2].includes(mode))fail('정답·해설 위치 설정을 확인하세요.');let a=d.items[index];if(!a)fail('문항을 선택하세요.');for(let [i,e] of d.items.entries())if(e.page===a.page&&e.group===a.group&&teacher(e)){d.tail=d.tail.replace(new RegExp('(?:^|\\n)GYO_QANSWER '+i+' [012](?=\\r?\\n|$)','g'),'');if(mode)d.tail+='\nGYO_QANSWER '+i+' '+mode+'\n';if(mode!==1)e.w=e.h=0}return openGyo(serializeGyo(d))}
function pureExamShadow(d,{draft=false}={}){
 examOptions(d);const checked=new Set();for(let row of d.meta.keyMap.get('GYO_QANSWER')??[]){let m=row.trim().match(/^GYO_QANSWER (\d+) ([12])$/);if(!m||checked.has(+m[1])||!teacher(d.items[+m[1]]??{}))fail('정답·해설 역할 정보가 올바르지 않거나 중복되었습니다.');checked.add(+m[1])}let out=openGyo(serializeGyo(d)),modes=new Map();
 for(let [i,e] of d.items.entries()){let mode=modeOf(d,i);if(!teacher(e)){if(mode)fail('문제 요소에 정답 역할 정보가 있습니다.');continue;}if(![0,1,2].includes(mode))fail('정답·해설 위치가 올바르지 않습니다.');let key=e.page+':'+e.group;if(modes.has(key)&&modes.get(key)!==mode)fail('한 문항의 정답·해설 위치가 서로 다릅니다.');modes.set(key,mode);
 if(!draft&&mode!==1&&(e.w!==0||e.h!==0))fail('숨겨진 정답에 실제 배치 정보가 남아 있습니다.');
 if(!draft&&mode===1&&(!(e.w>0&&e.h>0)))fail('문항 아래 정답·해설을 배치할 수 없습니다.');
 }
 // Preserve every other metadata row; established strict projector catches unknown/protected formats.
 out.tail=out.tail.replace(/(?:^|\n)GYO_QANSWER \d+ [012](?=\r?\n|$)/g,'');
 for(let [i,e] of out.items.entries())if(teacher(e)){e.w=e.h=0;out.tail+='\nGYO_QANSWER '+i+' 2\n'}
 return project(serializeGyo(out));
}
export function examShadow(d,{draft=false}={}){let m=mixedExamParts(d);if(m){let p=pureExamShadow(m.base,{draft}),raw=openGyo(p.student),count=m.base.items.filter(e=>!teacher(e)&&e.idx!==620).length;return {...p,questions:p.questions.map(q=>({...q,sourcePage:m.qpages[q.sourcePage-1]+1})),overlays:raw.items.slice(count).map(e=>({...e,page:m.qpages[e.page]}))}}let b=splitExam(d),p=pureExamShadow(b.suffix,{draft});if(!b.extra)return p;let raw=openGyo(p.student),count=b.suffix.items.filter(e=>!teacher(e)&&e.idx!==620).length;return {...p,overlays:raw.items.slice(count).map(e=>({...e,page:e.page+b.opts.start}))}}
// Existing independent ordinary paragraph before a verified exam section.
// No page/column movement, no group/source-role mutation, no rich/note metadata.
export function examPrefixTextTarget(d,i){
 try{
  let e=d.items[i],start=examOptions(d).start;
  if(!e||!isExamOrdinaryPage(d,e.page,start)||!plainPrefix(e)||/^heading:/.test(e.data)||e.x<19-.001||e.y<25-.001||e.x+e.w>191+.001||e.y+e.h>272+.001)return null;
  if(/^webflow:/.test(e.data)&&d.items.filter(x=>x.data===e.data).length!==1)return null;
  examShadow(d);let limit=272-e.y;
  for(let [j,f] of d.items.entries()){if(j===i||f.page!==e.page||f.x>=e.x+e.w-.001||f.x+f.w<=e.x+.001)continue;
   if(f.y<e.y+e.h-.001&&f.y+f.h>e.y+.001)return null;
   if(f.y>=e.y+e.h-.001)limit=Math.min(limit,Math.max(e.h,f.y-e.y-4));
  }
  return {i,e,limit}
 }catch{return null}
}
export function measureExamPrefixEdit(target,value,measure){
 let e=target.e,text=String(value).replace(/\r\n?/g,'\n');
 if(text.length>8000||/[\x00-\x08\x0b-\x1f\x7f\uE001-\uF8FF]/.test(text)||Array.from(text).some(ch=>ch.length===1&&/[\uD800-\uDFFF]/.test(ch)))fail('일반 문단의 텍스트 형식을 확인하세요.');
 let rows=measure({...e,text});if(!Array.isArray(rows)||rows.length<1)fail('일반 문단의 줄바꿈을 확인하세요.');
 let need=(1.1+Math.max(0,rows.length-1)*e.step)*e.pt*25.4/72,h=need<=e.h+.001?e.h:need+.28;
 if(!Number.isFinite(h)||h>target.limit+.001)fail('현재 일반 쪽의 독립 문단 안에 입력할 수 있는 높이를 넘었습니다.');
 return {text,h}
}
export function replaceExamPrefixText(source,i,value,measure){
 let t=examPrefixTextTarget(source,i);if(!t)fail('편집 가능한 독립 일반 문단을 선택하세요.');
 let next=measureExamPrefixEdit(t,value,measure);if(next.text===t.e.text&&next.h===t.e.h)return {doc:source,index:i,changed:false};
 let draft=openGyo(serializeGyo(source));Object.assign(draft.items[i],next);examShadow(draft);
 return {doc:openGyo(serializeGyo(draft)),index:i,changed:true}
}
export function appendExamSource(dest,source){let incoming=questionTemplate(source,'Question'),d=openGyo(serializeGyo(dest)),off=d.items.length,groupOffset=Math.max(0,...d.items.map(e=>e.group)),pg=d.pages++;
 for(let e of incoming.items)d.items.push(makeItem({...e,page:pg,group:e.group+groupOffset,raw:undefined,original:undefined}));
 for(let r of incoming.meta.rows)if(['GYO_BLOCK','GYO_QANSWER'].includes(r.k))d.tail+='\n'+r.line.trim().replace(/^(\S+)\s+\d+/,'$1 '+(r.id+off))+'\n';
 return openGyo(serializeGyo(d))
}
export async function nativeLayout(d,opts=examOptions(d)){examShadow(d,{draft:true});let r=await fetch('/api/native-exam-layout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({gyo:btoa(Array.from(serializeGyo(d),v=>String.fromCharCode(v)).join('')),options:opts})});if(!r.ok)throw Error(await r.text());let out=openGyo(await r.arrayBuffer());examShadow(out);return out}

// Question management is limited to verified, contiguous exam sections.
// Ordinary and teacher-only instruction pages are never crossed or reinterpreted.
export function examOrderRows(d){
 const opts=examOptions(d),runs=new Map();let section=0;for(let pg=opts.start;pg<d.pages;pg++){if(isExamOrdinaryPage(d,pg,opts.start)){section++;continue}runs.set(pg,section)}
 const rows=d.items.map((e,i)=>({e,i})).filter(x=>runs.has(x.e.page)&&x.e.idx===610&&x.e.data==='textbook:block:1').map(x=>({...x,section:runs.get(x.e.page),col:opts.columns===1?0:Math.max(0,Math.min(1,Math.floor((x.e.x-14)/95)))})).sort((a,b)=>a.e.page-b.e.page||a.col-b.col||a.e.y-b.e.y||a.e.x-b.e.x);
 return rows.map((x,i)=>({...x,ordinal:i+1,up:rows[i-1]?.section===x.section,down:rows[i+1]?.section===x.section,remove:rows[i-1]?.section===x.section||rows[i+1]?.section===x.section}))
}
function changeQuestionRun(d,localIndex,action){
 let before=examOrderRows(d),at=before.findIndex(x=>x.i===localIndex),row=before[at];if(!row||!(action==='up'?row.up:action==='down'?row.down:action==='delete'?row.remove:false))fail('이 구간의 처음이나 마지막 문항은 이동 또는 삭제할 수 없습니다.');
 let order=[...before];if(action==='delete')order.splice(at,1);else{let other=at+(action==='up'?-1:1);[order[other],order[at]]=[order[at],order[other]]}
 let out=blank(),opts=examOptions(d),map=new Map(),members=new Map();for(let [i,e] of d.items.entries()){let k=e.page+':'+e.group;if(!members.has(k))members.set(k,[]);members.get(k).push([i,e])}
 out.tail='\n'+(d.meta.keyMap.get('GYO_FOLIO')?.[0]?.trim()==='GYO_FOLIO 1'?'GYO_FOLIO 1\n':'')+'GYO_EXAM '+opts.columns+' '+JSON.stringify(opts.title)+' '+JSON.stringify(opts.metadata)+'\nGYO_LAYOUT '+examLayout(opts.columns)+'\n';
 for(let [j,row] of order.entries()){let slot=before[j],dx=(slot.col-row.col)*95,dy=slot.e.y-row.e.y,group=j+1;for(let [i,e] of members.get(row.e.page+':'+row.e.group)){map.set(i,out.items.length);out.items.push(makeItem({...e,page:slot.e.page,group,x:e.x+dx,y:e.y+dy,raw:undefined,original:undefined}))}}
 out.pages=Math.max(...out.items.map(e=>e.page))+1;for(let r of d.meta.rows)if(['GYO_BLOCK','GYO_QANSWER'].includes(r.k)&&map.has(r.id))out.tail+=remapIndexedRecord(r.line,map.get(r.id)).trim()+'\n';
 out=openGyo(serializeGyo(out));examShadow(out,{draft:true});return out
}
export function changeExamOrder(d,index,action){
 examShadow(d);const row=examOrderRows(d).find(x=>x.i===index);if(!row||!(action==='up'?row.up:action==='down'?row.down:action==='delete'?row.remove:false))fail('이 문항에서는 해당 조작을 할 수 없습니다.');let mixed=mixedExamParts(d),next;
 if(mixed){let seq=mixed.seq.map(b=>{if(!b.pages)return b;let run=mixed.slice(b.pages),page=b.pages.indexOf(row.e.page);if(page>=0){let i=run.items.findIndex(e=>e.page===page&&e.group===row.e.group&&e.idx===610);run=changeQuestionRun(run,i,action)}return {doc:run}});next=assembleExam(seq,mixed.opts,mixed.folio)}
 else {let b=splitExam(d),i=b.suffix.items.findIndex(e=>e.page===row.e.page-b.opts.start&&e.group===row.e.group&&e.idx===610);let n=changeQuestionRun(b.suffix,i,action);next=b.extra?combineExam(b.prefix,n,b.opts.start,b.teacherPages,b.opts.placement,b.folio):n}
 examShadow(next,{draft:true});return next
}

import {openGyo,serializeGyo,layout,makeItem,itemMeta} from './gyo.mjs';
import {project,questionTemplate} from './exam.mjs';
const fail=m=>{throw Error(m)};
export function examOptions(d){let r=d.meta.keyMap.get('GYO_EXAM')?.[0]?.trim(),m=r?.match(/^GYO_EXAM\s+([12])\s+("(?:\\.|[^"\\])*")\s+("(?:\\.|[^"\\])*")$/);if(!m)fail('지원하지 않는 시험지 서식입니다.');return {columns:+m[1],title:JSON.parse(m[2]),metadata:JSON.parse(m[3])}}
export function modeOf(d,i){let r=itemMeta(d,i,'GYO_QANSWER');return r?Number(r.trim().split(/\s+/)[2]):0}
export function teacher(e){return e.idx>=611&&e.idx<=615&&e.data==='textbook:block:1'}
export function setGroupMode(d,index,mode){if(![0,1,2].includes(mode))fail('정답·해설 위치 설정을 확인하세요.');let a=d.items[index];if(!a)fail('문항을 선택하세요.');for(let [i,e] of d.items.entries())if(e.page===a.page&&e.group===a.group&&teacher(e)){d.tail=d.tail.replace(new RegExp('(?:^|\\n)GYO_QANSWER '+i+' [012](?=\\r?\\n|$)','g'),'');if(mode)d.tail+='\nGYO_QANSWER '+i+' '+mode+'\n';if(mode!==1)e.w=e.h=0}return openGyo(serializeGyo(d))}
export function examShadow(d,{draft=false}={}){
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
export function appendExamSource(dest,source){let incoming=questionTemplate(source,'Question'),d=openGyo(serializeGyo(dest)),off=d.items.length,groupOffset=Math.max(0,...d.items.map(e=>e.group)),pg=d.pages++;
 for(let e of incoming.items)d.items.push(makeItem({...e,page:pg,group:e.group+groupOffset,raw:undefined,original:undefined}));
 for(let r of incoming.meta.rows)if(['GYO_BLOCK','GYO_QANSWER'].includes(r.k))d.tail+='\n'+r.line.trim().replace(/^(\S+)\s+\d+/,'$1 '+(r.id+off))+'\n';
 return openGyo(serializeGyo(d))
}
export async function nativeLayout(d,opts=examOptions(d)){examShadow(d,{draft:true});let r=await fetch('/api/native-exam-layout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({gyo:btoa(Array.from(serializeGyo(d),v=>String.fromCharCode(v)).join('')),options:opts})});if(!r.ok)throw Error(await r.text());let out=openGyo(await r.arrayBuffer());examShadow(out);return out}

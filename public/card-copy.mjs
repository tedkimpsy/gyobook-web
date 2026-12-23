// Portable copy-only implementation of R54.5 CardCopy::save, command 28510.
// The caller must finish any pending editor changes before passing GYO bytes.
import {openGyo,serializeGyo,tailInfo} from './gyo.mjs';
const isLabel=e=>e.kind===0&&e.type===41&&((e.idx>=3&&e.idx<=6)||(e.idx>=10&&e.idx<=13));
function records(t){
 let start=0,quote=false,escaped=false,out=[];
 for(let i=0;i<t.length;i++){
  const c=t[i];if(escaped){escaped=false;continue}if(quote&&c==='\\'){escaped=true;continue}if(c==='"'){quote=!quote;continue}
  if(!quote&&c==='\n'){out.push(t.slice(start,i+1));start=i+1}
 }if(start<t.length)out.push(t.slice(start));if(quote)throw Error('손상된 메타데이터');return out;
}
export function t41CopyPlan(raw){
 const d=openGyo(raw),seen=new Set(),changes=[],kept=[];
 for(const r of records(d.tail)){
  if(!/^\s*GYO_CELL(?:\s|$)/.test(r)){kept.push(r);continue}
  const m=r.match(/^\s*GYO_CELL\s+(\d+)\s+([02])\s*$/);
  if(!m)throw Error('올바르지 않은 셀 정렬 레코드');
  const i=Number(m[1]),v=Number(m[2]),e=d.items[i];
  if(!e||e.kind!==0||seen.has(i))throw Error('중복 또는 비텍스트 셀 정렬 레코드');seen.add(i);
  if(!isLabel(e)){kept.push(r);continue}
  // Native CellSlots::stored requires abs(blockKind) == 1041.
  const block=d.meta.objectMap.get(i)?.get('GYO_BLOCK')?.trim().split(/\s+/);
  if(!block||Math.abs(Number(block[2]))!==1041)throw Error('T41 셀의 원본 블록 메타데이터가 없습니다.');
  if(!Number.isFinite(e.pt)||e.pt<=0)throw Error('잘못된 글자 크기');
  const offset=(v===0?-1.4:1.4)*e.pt/10.5;
  changes.push({index:i,role:e.idx,vertical:v,fromY:e.y,toY:e.y-offset});
 }
 return {document:d,changes,tail:kept.join('')}
}
export function t41OldCopy(raw){
 const p=t41CopyPlan(raw);
 if(!p.changes.length)return {count:0,bytes:null,changes:[]};
 for(const c of p.changes)p.document.items[c.index].y=c.toY;
 p.document.tail=p.tail;p.document.meta=tailInfo(p.tail);
 const bytes=serializeGyo(p.document);openGyo(bytes);
 return {count:p.changes.length,bytes,changes:p.changes}
}
export function t41CopyName(name){
 const stem=String(name||'새 문서').replace(/^.*[\\/]/,'').replace(/\.gyo$/i,'');
 return (stem.length<=220&&stem?stem:'교재')+'_T41_구판용.gyo'
}

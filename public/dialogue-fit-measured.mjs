import {readRich} from './rich-core.mjs';
import {measureTextBatch} from './measure-text.mjs';
import {fitDialoguePortable} from './dialogue-model.mjs';
import {itemFont,nativeTypo} from './gyo.mjs';
const assert=(x,m)=>{if(!x)throw Error(m)};
const key=(e,text=e.text)=>[e._measureId,e.pt,e.bold,e.step,e.align,text].join('\0');
const mm35=pt=>pt*25.4/(72*350);
function field(candidate,i,e,text,width){let typo=nativeTypo(candidate,i,e);return {id:String(i)+':'+text.length,text,widthMM:width,pt:e.pt,step:e.step,font:itemFont(candidate,i),weight:Number(typo.weight),align:['left','center','right'][e.align]||'left',wrapMode:'legacy',tracking:/^-?[\d.]+em$/.test(typo.tracking)?parseFloat(typo.tracking):0}}
export async function fitDialogueMeasured(candidate,width,{measureBatch=measureTextBatch,measurementOpts={}}={}){
 candidate={...candidate,items:candidate.items.map((e,i)=>({...e,_measureId:i}))};const p=candidate.items,pair=p.length>=6&&p.at(-2).data==='textbook:block:1:dialogue-marker',n=Math.floor((p.length-2)/2)-Number(pair),wide=width>=61;assert(n>=1,'대화 데이터 구조 오류');for(let i=1;i<p.length;i++){let runs=readRich(candidate,i).runs;assert(!runs.some(r=>r.size||r.face||(r.flags&3)),'크기·굵기·기울임·글꼴이 혼합된 대화는 기존 원본 조판이 필요합니다. 서식은 변경하지 않았습니다.')}
 // Original GDI measures the entire speaker lines with a 350-pixel em.
 const labels=[];for(let j=0;j<n+Number(pair);j++){let i=2+2*j,e=p[i];for(let l of e.text.split('\n'))if(l)labels.push({i,e,l})}
 const advances=new Map(),glyphs=new Map(),seg=new Intl.Segmenter('ko',{granularity:'grapheme'});for(let a of labels){a.glyphKeys=[];for(let {segment} of seg.segment(a.l)){let q=field(candidate,a.i,a.e,segment,297),k=JSON.stringify([q.font,q.weight,q.pt,q.tracking,segment]);a.glyphKeys.push(k);if(!glyphs.has(k))glyphs.set(k,{...q,id:k})}}
 const unique=[...glyphs.values()],values=new Map();for(let off=0;off<unique.length;off+=2000){let batch=unique.slice(off,off+2000),measured=await measureBatch(batch,measurementOpts);for(let[j,q]of batch.entries()){let unit=mm35(q.pt);values.set(q.id,Math.round(measured[j].maxLineWidthMM/unit)*unit)}}for(let a of labels)advances.set(key(a.e,a.l),a.glyphKeys.reduce((sum,k)=>sum+values.get(k),0));
 const longest=Math.max(0,...advances.values()),lane=wide?Math.max(9,Math.min(longest+1,Math.min(27,width*.32))):0,bodyX=wide?lane+4.2:2,commentX=wide?lane+4.2:Math.min(width*.4,Math.max(9,longest+1)+2),texts=[];
 for(let i=1;i<p.length;i++){let e=p[i],w=i===1?width:i<2+2*n?(i%2?width-bodyX:wide?lane:width):pair?(i===p.length-2?wide?lane:commentX-2:width-commentX):width;
  assert(e.kind===0,'대화 텍스트 구조 오류');texts.push({i,e,w});}
 const rows=await measureBatch(texts.map(a=>({...field(candidate,a.i,a.e,a.e.text,a.w),id:'text-'+a.i})),measurementOpts),counts=new Map();
 for(let[j,a]of texts.entries()){let r=rows[j];assert(r&&r.rows?.length>=1,'텍스트 줄 측정 실패');counts.set(key({...a.e,w:a.w})+'\0'+a.w.toFixed(6),r.rows.length)}
 return fitDialoguePortable(candidate,width,{advance:(e,l)=>advances.get(key(e,l))??0,measure:e=>{let r=counts.get(key(e)+'\0'+e.w.toFixed(6));assert(Number.isInteger(r),'대화 측정 결과 불일치');return r}})
}
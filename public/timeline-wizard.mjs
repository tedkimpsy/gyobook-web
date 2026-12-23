import {hasRich} from './rich-render.mjs';
import {rawRows} from './raw-rows.mjs';
import {plotSVG} from './plot-wizard.mjs';
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
export function openTimeline(doc,index){
 const e=doc.items[index];check(e?.type===35&&e.group>0,'시간선 그룹을 선택하세요.');
 const ids=doc.items.map((q,i)=>({q,i})).filter(({q})=>q.page===e.page&&q.group===e.group&&q.type===35).sort((a,b)=>a.q.idx-b.q.idx).map(x=>x.i),g=ids.map(i=>doc.items[i]);
 check(g.length===26&&g.every((q,i)=>q.idx===i)&&g[0].kind===3&&Math.abs(g[0].h)<.001&&g[0].w>20,'원본 시간선 형태가 아닙니다.');
 check(g[0].data==='PlateTimeline/1'||g[0].data==='', '원본 시간선이 아닙니다.');
 for(let j=0;j<5;j++){let k=1+5*j;check(g[k].kind===2&&g[k+1].kind===0&&g[k+1].text===String(j+1).padStart(2,'0')&&g.slice(k+2,k+5).every(x=>x.kind===0),'시간선의 원본 요소 순서가 다릅니다.');
  if(!g[0].data)check(Math.abs(g[k].y+g[k].h/2-g[0].y)<.08&&Math.abs(g[k].x+g[k].w/2-(g[0].x+g[0].w*j/4))<.08,'원본 시간선 배치가 아닙니다.')}
 return {ids,g,rows:Array.from({length:5},(_,j)=>g.slice(3+5*j,6+5*j).map(q=>q.text))}
}
export function applyTimeline(doc,opened,rows,wrap=rawRows){
 check(rows.length===5&&rows.every(r=>r.length===3),'기존 시간선은 5개 지점입니다.');
 let items=doc.items.slice(),group=opened.g.slice();
 rows.forEach((row,j)=>row.forEach((text,c)=>{let k=3+5*j+c,ix=opened.ids[k],q=group[k];check(typeof text==='string'&&text.length<=150&&!/[\x00-\x1f\x7f]|\p{Surrogate}/u.test(text),'한 줄에 150자까지 입력하세요.');
  if(text!==q.text){check(!hasRich(doc,ix),'개별 글자 서식은 문서 본문에서 수정하세요.');let next={...q,text};check(wrap(next,ix,doc).length===1,'문구가 원본 칸보다 깁니다. 짧게 나누어 입력하세요.');items[ix]=next;group[k]=next}}));
 return {doc:{...doc,items},group,selected:opened.ids[0]}
}
export function mountTimelineWizard(host,{doc,index,onChange,onCancel}){
 const opened=openTimeline(doc,index),rows=opened.rows.map(r=>[...r]);let d=host.ownerDocument;const el=(tag,text='',parent)=>{let q=d.createElement(tag);q.textContent=text;if(parent)parent.append(q);return q};
 let root=el('section','',host);el('h2','기록 시간선 편집',root);let form=el('div','',root);form.style.cssText='font-size:13px;color:#52645c';form.textContent='5개 지점 · 제목 한 줄, 설명 두 줄';
 let table=el('div','',root);table.style.cssText='display:grid;gap:12px;max-height:520px;overflow:auto';
 let controls=el('div','',root),preview=el('div','',root),err=el('div','',root),footer=el('div','',root);err.role='status';err.style.color='#a32c2c';
 let cancel=el('button','취소',footer),apply=el('button','적용',footer);cancel.type=apply.type='button';apply.className='primary';
 let result=null;const refresh=()=>{try{result=applyTimeline(doc,opened,rows);preview.innerHTML=plotSVG(result.group);preview.firstElementChild.style.width='100%';err.textContent='';apply.disabled=false}catch(e){err.textContent=e.message;apply.disabled=true}};
 rows.forEach((row,j)=>{let panel=el('section','',table);panel.style.cssText='display:grid;gap:6px;border:1px solid #d7e3da;border-radius:8px;padding:10px';el('b',String(j+1).padStart(2,'0'),panel);row.forEach((s,c)=>{let l=el('label',['제목','설명 첫째 줄','설명 둘째 줄'][c],panel);l.style.cssText='display:grid;gap:4px';let campo=el('input','',l);campo.value=s;campo.setAttribute('aria-label',String(j+1)+' '+l.textContent);campo.style.cssText='font:inherit;padding:8px;min-width:0;border:1px solid #cbd8d2;border-radius:7px;color:#243a32;background:#fff';campo.oninput=()=>{row[c]=campo.value;refresh()}})});
 cancel.onclick=onCancel;apply.onclick=()=>{if(result&&!apply.disabled)onChange(result.doc,result)};refresh();return {element:root}
}

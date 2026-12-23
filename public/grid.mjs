import {captionPair} from './flow-attachments.mjs';
import {tailInfo} from './gyo.mjs';
import {readReferences,renumberReferences} from './reference-core.mjs';
// R54.5 page_layout.h + GridRegions / GridCanvas geometry.
// Physical millimeters; preview always copies prior layout; mutation on apply only.
import {frames,validateLayout,readDocumentMeta,serializeDocumentMeta} from './document-meta.mjs';
import {indexNotes,printableText,projectNotes} from './notes.mjs';
import {canMixedFlow} from './mixed-flow.mjs';
const gridStoryId=e=>e?.kind===0&&/^webflow:v1:[0-9a-f-]{36}$/.test(e.data)?e.data:null;
import {indexedRecordPattern,remapIndexedRecord,openGyo,serializeGyo,itemBlock,makeItem} from './gyo.mjs';
const clone=x=>structuredClone(x),bad=m=>{throw Error(m)},assert=(ok,m)=>{if(!ok)bad(m)};
const dims=p=>p.landscape?{w:297,h:210}:{w:210,h:297};
const regions=p=>p.regions.length?clone(p.regions):[{end:1,gutter:p.gutter,weights:Array(p.columns).fill(1)}];
const finish=p=>validateLayout(p);
const currentRegion=(p,r)=>regions(p)[r];
const extent=p=>dims(p).h-p.top-p.bottom;
export const GRID_SHAPES={one:[1],two:[1,1],leftWide:[7,3],rightWide:[3,7],three:[1,1,1]};
export const MAGAZINE_RECIPES={one:[2,1],two:[1,2],leftWide:[3,1],rightWide:[1,3],three:[1,2,1],mix:[2,1,2]};
export function preset(layout,id,current=0,magazine=false){
 let p=clone(layout),old=regions(p);assert(current>=0&&current<old.length,'Invalid region');
 if(magazine){
  const counts=MAGAZINE_RECIPES[id];assert(counts,'Unknown magazine recipe');
  p.regions=counts.map((n,i)=>({end:i===counts.length-1?1:old.length===counts.length?old[i].end:counts.length===2?(['one','leftWide'].includes(id)?.53:.47):i===0?.25:.72,gutter:old.length===counts.length?old[i].gutter:p.gutter,weights:Array(n).fill(1)}));
 }else if(id==='mix')p.regions=[{end:.21,gutter:p.gutter,weights:[1]},{end:.54,gutter:p.gutter,weights:[7,3]},{end:.82,gutter:p.gutter,weights:[1,1,1]},{end:1,gutter:p.gutter,weights:[1]}];
 else{
  const w=GRID_SHAPES[id];assert(w,'Unknown shape');
  if(old.length===1&&!['leftWide','rightWide'].includes(id)){p.regions=[];p.columns=w.length;p.gutter=old[0].gutter}
  else{p.regions=old;p.regions[current].weights=w.slice()}
 }return finish(p)
}
export function splitRegion(layout,current){
 let p=clone(layout);p.regions=regions(p);assert(p.regions.length<8&&current>=0&&current<p.regions.length,'Region limit');
 let r=clone(p.regions[current]);r.end=((p.regions[current-1]?.end??0)+r.end)*.5;p.regions.splice(current,0,r);return finish(p)
}
export function removeRegion(layout,current){
 let p=clone(layout);p.regions=regions(p);assert(p.regions.length>1&&current>=0&&current<p.regions.length,'Cannot remove only region');
 if(current>0)p.regions[current-1].end=p.regions[current].end;p.regions.splice(current,1);p.regions.at(-1).end=1;return finish(p)
}
export function resizeBoundary(layout,grip,deltaMM){
 let p=clone(layout),r=grip.row;
 assert(Number.isFinite(deltaMM)&&Number.isInteger(r)&&r>=0&&r<regions(p).length,'Invalid grid gesture');
 p.regions=regions(p);
 if(grip.kind==='sections'){assert(r<p.regions.length-1,'Final section cannot move');p.regions[r].end+=deltaMM/extent(p)}
 else if(grip.kind==='columns'){
  let q=p.regions[r],c=grip.col;assert(Number.isInteger(c)&&c>=0&&c<q.weights.length-1,'Invalid divider');
  let sum=q.weights.reduce((a,b)=>a+b,0),usable=dims(p).w-p.left-p.right-(q.weights.length-1)*q.gutter,d=deltaMM*sum/usable;
  q.weights[c]+=d;q.weights[c+1]-=d
 }else bad('Unknown divider');
 return finish(p)
}
export function boundaryGrips(layout){
 let out=[],rs=regions(layout),f=frames(layout);
 for(let r=0;r<rs.length;r++){
  let rr=f.filter(x=>x.r===r);if(r+1<rs.length)out.push({kind:'sections',row:r,col:-1,x:layout.left,y:rr[0].b,w:dims(layout).w-layout.left-layout.right,h:0});
  for(let c=0;c<rr.length-1;c++){let q=rr[c];out.push({kind:'columns',row:r,col:c,x:q.x+q.w+rs[r].gutter*.5,y:q.y,w:0,h:q.b-q.y})}
 }return out;
}
export class GridGesture{
 constructor(layout,grip,identity){this.base=clone(layout);this.preview=clone(layout);this.grip=clone(grip);this.identity=identity;this.moved=false;this.rejected=false}
 motion(deltaPixels,scale,identity){
  if(identity!==this.identity){this.cancel();return null}assert(Number.isFinite(scale)&&scale>0,'Invalid scale');
  if(!this.moved&&Math.abs(deltaPixels)<3)return clone(this.preview);this.moved=true;
  try{this.preview=resizeBoundary(this.base,this.grip,deltaPixels/scale);this.rejected=false}catch(e){this.rejected=true}return clone(this.preview)
 }
 release(identity){let v=identity===this.identity&&this.moved&&!this.rejected?clone(this.preview):null;this.cancel();return v}
 cancel(){this.moved=false;this.rejected=true;this.preview=clone(this.base)}
}
export function cellAt(layout,x,y){
 const rs=regions(layout),f=frames(layout);let r=f.find(v=>y<v.b-.0001)?.r??f.at(-1).r,rr=f.filter(v=>v.r===r);
 return rr.find((q,i)=>i===rr.length-1||x<q.x+q.w+rs[r].gutter*.5)
}
export function lowerFrame(layout){const r=regions(layout);if(r.length<2||r.at(-1).weights.length!==1||!r.slice(0,-1).some(q=>q.weights.length>1))return null;return frames(layout).at(-1)}

// Apply to ordinary text flow without silently rescaling or moving pinned
// artwork. A host with full BookFlow block rebuild can inject its own reflow.
// Unique anchors are pinned in their original physical coordinates; reflow only other ordinary body blocks. Never move or rewrite anchors.
export function separateGridNotes(doc,target=-1){const m=readDocumentMeta(doc),names=Object.keys(m.notes);if(!names.length)return [];assert(!(m.exam||Object.keys(m.teacher).length),'시험지 주석과 단 편집은 별도 작업이 필요합니다.');const counts=new Map();for(let [i,e] of doc.items.entries()){if(e.kind||e.type)continue;for(let [j,c] of Array.from(e.text).entries()){let id=c.charCodeAt(0)-0xe000;if(!m.notes[id])continue;assert(!counts.has(id),'중복된 주석 연결을 확인하세요.');counts.set(id,{page:e.page,index:i,text:e.text,x:e.x,y:e.y,w:e.w,h:e.h,group:e.group});}}assert(counts.size===names.length,'연결되지 않은 주석이 있습니다. 주석을 확인하세요.');return indexNotes(doc,m).order.map(r=>({id:r.id,number:r.number,end:r.end,body:r.body,page:r.page,...counts.get(r.id),index:undefined}));}
function sameNotes(before,after){assert(JSON.stringify(before)===JSON.stringify(after),'주석 연결 또는 정렬이 변경되어 작업을 중단합니다.')}
// Native notes_projection.h computes bottom full-page footnotes, independent of columns.
// Reserve enough for short notes, or a bounded room for footnotes and continuation label for long notes.
export function noteFloor(doc,m,page,layout,wrap){let refs=indexNotes(doc,m).order.filter(r=>r.page===page&&!r.end);if(!refs.length)return Infinity;assert(typeof wrap==='function','각주 실측 줄배치 필요');let W=dims(layout).w,H=dims(layout).h,w=W-layout.left-layout.right,bottom=Math.min(H-layout.bottom,m.folio?H-16.5:Infinity)-2;let measure=(text,pt=9)=>{let e=makeItem({page,x:layout.left,y:0,w,pt,step:1.42,text}),rows=wrap(e,-1,doc);assert(Array.isArray(rows)&&rows.join('')===text.replace(/[\r\n]/g,''),'각주 줄배치 원문 불일치');return (1.1+Math.max(0,rows.length-1)*e.step)*pt*25.4/72+.3};let total=refs.reduce((a,r)=>a+measure(r.number+'.  '+r.body),0)+1.8*Math.max(0,refs.length-1),cap=Math.max(22,(bottom-layout.top)*.28),hint=measure('각주가 문서 끝에서 이어집니다.',8)+1.8;let reserve=Math.min(total,cap);if(total>cap)reserve=Math.max(hint+4.1,reserve);return bottom-4.1-reserve-8;}
function validatePinnedNotes(doc,wrap){if(!doc.meta.keyMap.has('GYO_NOTE'))return;let p=projectNotes(doc,{wrap});assert(p.clash<0,'각주 영역과 고정 개체가 겹칩니다. 원본 위치를 유지하므로 구획을 조정하세요.');assert(!p.limit,'각주 출력 페이지 한도');}
export function applyGrid(source,page,layout,{wrap,isFlow,measurePair,reflow}={}){
 // The only detachable metadata here is an actual native figure caption whose
 // positive key belongs to an explicit two-member image group. Never strip a
 // connected reference, protected note, exam, free caption or unrelated field.
 if(source.meta.keyMap.has('GYO_BOOKREF')){
  const refs=readReferences(source).refs,bindings=[];let valid=refs.size>0;
  for(const [idx,r]of refs){const pair=captionPair(source,idx);if(!pair||pair.caption!==idx||r.links.size||r.id<=0){valid=false;break}const e=source.items[idx],im=source.items[pair.image];bindings.push({group:e.group,id:r.id,stamp:[e.page,e.x,e.y,e.w,e.h,e.text,im.page,im.x,im.y,im.w,im.h,im.data]})}
  if(valid&&source.items.some(e=>gridStoryId(e))&&new Set(source.items.map(gridStoryId).filter(Boolean)).size===1){
   const tmp=openGyo(serializeGyo(source));tmp.tail=tmp.tail.split('\n').filter(l=>!/^\s*GYO_BOOKREF(?:\s|$)/.test(l)).join('\n');tmp.meta=tailInfo(tmp.tail);
   const next=applyGrid(tmp,page,layout,{wrap,isFlow,measurePair,reflow});
   for(const b of bindings){const g=next.items.map((e,i)=>({e,i})).filter(x=>x.e.group===b.group);const cap=g.find(x=>x.e.kind===0),pic=g.find(x=>x.e.kind===5);assert(g.length===2&&cap&&pic,'그림과 캡션 연결을 보존할 수 없습니다.');const e=cap.e,im=pic.e;assert(JSON.stringify([e.page,e.x,e.y,e.w,e.h,e.text,im.page,im.x,im.y,im.w,im.h,im.data])===JSON.stringify(b.stamp),'고정 그림 또는 캡션 위치가 달라졌습니다.');next.tail+='\nGYO_BOOKREF '+cap.i+' '+b.id+' 0\n'}
   next.meta=tailInfo(next.tail);const result=renumberReferences(next);for(const [idx,r]of readReferences(result).refs)assert(!!captionPair(result,idx)&&bindings.some(b=>b.id===r.id),'캡션 연결을 보존할 수 없습니다.');return result;
  }
 }
 const gen=populatedMixed(source,page);if(gen&&typeof measurePair==='function'){const f=frames(layout),rr=regions(layout),same=rr.length===gen.rows.length&&rr.every((r,j)=>r.weights.length===gen.rows[j].cells.length);let rows=gen.rows;if(!same){rows=rr.map(r=>({cells:r.weights.map(()=>[]),weights:r.weights.slice(),gutter:r.gutter,want:0}));let k=0,y=f[0].y;for(let i of gen.rows.flatMap(r=>r.cells.flat())){while(k<f.length){let q=f[k],u=gen.units.get(i),h=u.body?measurePair({...source.items[i],w:q.w}):Math.max(.25,u.box.h);if((u.body||u.box.w+.5<=q.w)&&Number.isFinite(h)&&h>0&&y+h<=q.b-.3){rows[q.r].cells[q.c].push(i);y+=h+layout.gap;break}k++;if(k<f.length)y=f[k].y}assert(k<f.length,'원래 크기를 유지하며 새 구역에 배치할 공간이 부족합니다.')}}return layoutPopulatedMixed(source,page,gen,rows,clone(layout),measurePair,false)}
 const mix=mixedSideInfo(source,page);if(mix&&mix.mode==='pair'&&typeof measurePair==='function')return layoutMixed(source,page,mix,clone(layout),mix.bodyFirst,frames(layout).length===1,measurePair,false);
  const populated=multiRows(source,page);if(populated&&typeof measurePair==='function'){const f=frames(layout),rr=regions(layout),same=rr.length===populated.rows.length&&rr.every((r,j)=>r.weights.length===populated.rows[j].cells.length);let rows=populated.rows;if(!same){rows=rr.map(r=>({cells:r.weights.map(()=>[]),weights:r.weights.slice(),gutter:r.gutter,want:0}));let k=0,y=f[0].y;for(let i of populated.rows.flatMap(r=>r.cells.flat())){while(k<f.length){let q=f[k],h=measurePair({...source.items[i],w:q.w});assert(Number.isFinite(h)&&h>0,'본문 높이 측정이 필요합니다.');if(y+h<=q.b-.3){rows[q.r].cells[q.c].push(i);y+=h+layout.gap;break}k++;if(k<f.length)y=f[k].y}assert(k<f.length,'본문 전체를 새 단에 배치할 공간이 부족합니다. 구역 크기를 조정하세요.')}}return layoutMulti(source,page,populated,rows,clone(layout),measurePair,false)}
  const tr=threeRows(source,page);if(tr&&!tr.single&&typeof measurePair==='function'&&frames(layout).length===3&&tr.rows.every((r,j)=>frames(layout).filter(x=>x.r===j).length===r.length))return layoutThree(source,page,tr.rows,clone(layout),measurePair,false);
 const pair=source.items.map((e,i)=>({e,i})).filter(x=>x.e.page===page).sort((a,b)=>a.e.x-b.e.x);
 if(pair.length===2&&sidePairMode(source,page,pair[0].i)==='pair'){assert(typeof wrap==='function','실측 줄배치 함수 필요');return layoutSidePair(source,page,pair.map(x=>x.i),clone(layout),typeof measurePair==='function'?measurePair:e=>{let rows=wrap(e,-1,source);return (1.1+Math.max(0,rows.length-1)*e.step)*e.pt*25.4/72+.8});}
 const d=openGyo(serializeGyo(source)),m=readDocumentMeta(d);assert(Number.isInteger(page)&&page>=0&&page<d.pages,'Invalid page');finish(layout);
 assert(!(m.exam||Object.keys(m.teacher).length),'시험지는 정해진 시험지 레이아웃을 사용합니다.');
 assert(!d.items.some(e=>e.page===page&&(/^(cover:|toc:)/.test(e.data))),'고정 표지·목차는 임의 재배치하지 않습니다.');
 const anchored=separateGridNotes(d,page);assert(!m.other.some(e=>/^\s*GYO_(?:TEXT2?|BOOKREF|QANSWER|ROLE|SPARK_CELL|NOTE)\b/.test(e)),'범위가 연결된 문서에는 원본 BookFlow 범위 변환이 필요합니다.');
 const old=m.sheets[page]??m.layout,nextFrames=frames(layout),noteRefs=indexNotes(d,m),hasLocalNotes=anchored.some(n=>n.page===page);if(hasLocalNotes)assert(['landscape','left','right','top','bottom'].every(k=>old[k]===layout[k]),'각주가 연결된 쪽의 용지와 여백은 그대로 유지합니다.');const anchorItems=new Set(noteRefs.order.filter(n=>n.page===page).map(n=>n.index)),anchorGroups=new Set([...anchorItems].map(i=>d.items[i].group).filter(Boolean)),floor=noteFloor(d,m,page,layout,wrap);const baseFlow=isFlow??((e,i)=>!e.kind&&!e.type&&(e.idx===-3||!!gridStoryId(e)||e.data.startsWith('flow:')||itemBlock(d,i)===1));const flow=(e,i)=>!anchorItems.has(i)&&!anchorGroups.has(e.group)&&baseFlow(e,i);
 const selected=d.items.map((e,i)=>({e,i})).filter(({e})=>e.page===page);
 const moving=selected.filter(({e,i})=>flow(e,i));
 const webStories=new Map();for(let {e}of moving){let id=gridStoryId(e);if(!id||webStories.has(id))continue;assert(canMixedFlow(d,id,gridStoryId),'이 본문은 안전한 연속 구역 편집을 지원하지 않습니다.');webStories.set(id,d.items.filter(x=>gridStoryId(x)===id).map(x=>x.text).join(''))}
 assert(!moving.some(({e})=>e.group&&d.items.some(f=>f.group===e.group&&f.page!==page)),'페이지를 가로지르는 연결 개체는 단독 배치하지 않습니다.');
 assert(!anchored.length||!selected.some(({e})=>e.data?.startsWith('webflow:v1:')),'연속 본문은 기존 연결 구조를 보존해야 합니다. 현재는 독립 문단의 단 편집을 지원합니다.');
 assert(!moving.some(({e})=>e.group&&selected.some(({e:f})=>f.group===e.group&&(f.kind||f.type))),'복합 블록 재조립이 필요합니다.');
 const ordered=moving.sort((a,b)=>{let x=cellAt(old,a.e.x,a.e.y),y=cellAt(old,b.e.x,b.e.y);return x.r-y.r||x.c-y.c||a.e.y-b.e.y||a.e.x-b.e.x||a.i-b.i});
 const order=[],merged=new Set();
 for(let q of ordered){
   let prev=order.at(-1),e=q.e;
   if(e.data==='flow:continued'){
    assert(prev&&prev.e.group===e.group&&e.group>0&&['pt','step','bold','align','fg'].every(k=>prev.e[k]===e[k]),'연결된 본문 조각의 원본 단락을 확인할 수 없습니다.');
    prev.e={...prev.e,text:prev.e.text+e.text};merged.add(q.i)
   }else order.push({...q,e:{...q.e}})
 }
 let col=0,y=nextFrames[0].y;const pinned=selected.filter(({e,i})=>!flow(e,i)).map(({e})=>e);
 assert(pinned.every(e=>e.x>=0&&e.y>=0&&e.x+e.w<=dims(layout).w+.01&&e.y+e.h<=dims(layout).h+.01),'자유배치 객체가 새 페이지 바깥으로 나갑니다.');
 if(webStories.size===1&&moving.every(({e})=>!!gridStoryId(e))&&typeof reflow==='function'){
   const [id,text]=webStories.entries().next().value,other=d.items.filter(e=>gridStoryId(e)!==id);
   m.sheets[page]=clone(layout);d.tail=serializeDocumentMeta(d,m);
   const candidate=openGyo(serializeGyo(d)),result=reflow(candidate,id,text);
   const output=openGyo(serializeGyo(result));assert(canMixedFlow(output,id,gridStoryId)&&output.items.filter(e=>gridStoryId(e)===id).map(e=>e.text).join('')===text,'연속 본문의 원문 또는 편집 상태가 달라져 취소했습니다.');
   assert(JSON.stringify(output.items.filter(e=>gridStoryId(e)!==id))===JSON.stringify(other),'구역 변경 중 고정 개체가 달라져 취소했습니다.');
   sameNotes(anchored,separateGridNotes(output));validatePinnedNotes(output,wrap);return output;
 }
 if(order.length)assert(typeof wrap==='function','실측 줄배치 함수 필요');
 const oldFrames=frames(old),oldRegions=regions(old),newRegions=regions(layout);
 const sameCells=oldRegions.length===newRegions.length&&oldRegions.every((q,i)=>q.weights.length===newRegions[i].weights.length)&&newRegions.length>1;
 const parts=new Map();let maxGroup=Math.max(0,...d.items.map(e=>e.group));
 const next=()=>{if(++col>=nextFrames.length)return false;y=nextFrames[col].y;return true};
 const gapFor=i=>{let r=d.meta.objectMap.get(i)?.get('GYO_GAP');let n=Number(r?.trim().split(/\s+/)[2]);return Number.isFinite(n)&&n>=0?n:layout.gap};
 // Reserve pinned intervals with normal BookFlow vertical clearance,
 // including their actual text ink, not only their logical boxes.
 function stops(f){
   let groups=new Map(),out=[];
   for(let p of pinned){
     let i=d.items.indexOf(p),h=p.h;
     if(p.kind===0&&p.text&&typeof wrap==='function'){let q=anchorItems.has(i)?{...p,text:printableText(p.text,noteRefs)}:p,r=wrap(q,i,d);h=Math.max(h,(1.1+Math.max(0,r.length-1)*p.step)*p.pt*25.4/72)}
     let b={l:p.x,r:p.x+p.w,t:p.y,b:p.y+h};
     if(p.group>0){let k=groups.get(p.group);if(k){k.l=Math.min(k.l,b.l);k.r=Math.max(k.r,b.r);k.t=Math.min(k.t,b.t);k.b=Math.max(k.b,b.b)}else groups.set(p.group,b)}else out.push(b)
   }out.push(...groups.values());let pad=Math.max(1.5,layout.gap);
   return out.filter(b=>b.r>=f.x-.2&&b.l<=f.x+f.w+.2).map(b=>[b.t-pad,b.b+pad]).sort((a,b)=>a[0]-b[0])
 }
 function spaceFor(first){
  for(;;){if(col>=nextFrames.length)return null;let f=nextFrames[col],limit=Math.min(f.b,floor);
   if(m.folio&&f.x+f.w>dims(layout).w-29&&f.x<dims(layout).w-18)limit=Math.min(limit,dims(layout).h-16.5);
   let stop=stops(f).filter(x=>x[1]>y+1e-7);while(stop.length&&stop[0][0]<=y+1e-7){y=Math.max(y,stop.shift()[1])}
   let bottom=stop.length?Math.min(limit,stop[0][0]):limit;
   if(y+first<=bottom+1e-7)return {f,bottom,limit};
   if(stop.length&&stop[0][0]<limit){y=Math.max(y,stop[0][1]);continue}
   if(!next())return null
  }
 }
 for(let {e,i} of order){
   
   if(sameCells){let prior=cellAt(old,e.x+.01,e.y+.01),desired=oldFrames.findIndex(f=>f.r===prior.r&&f.c===prior.c);while(col<desired)assert(next(),'현재 내용이 구획에 들어가지 않습니다.')}
   let original=e.text.replaceAll('\r',''),pos=0,emitted=false,out=[],story=gridStoryId(e),group=story?0:e.group||++maxGroup;
   const first=Math.max(2,1.1*e.pt*25.4/72+.25),step=e.step*e.pt*25.4/72;
   do{
     let space=spaceFor(first);assert(space,'현재 내용이 이 쪽에 들어가지 않습니다. 구획 높이 또는 너비를 조정하세요.');
     let {f,bottom,limit}=space,box={...e,x:f.x,y,w:f.w,text:original.slice(pos)},rows=wrap(box,i,d);
     assert(Array.isArray(rows)&&rows.join('')===box.text.replaceAll('\n',''),'줄배치 원문이 변경되었습니다.');
     if(!rows.length)rows=[''];let available=1+Math.floor((bottom-y-first+1e-7)/step);
     if(available===1&&rows.length>1&&step+first<145&&(y>f.y+1e-7||bottom<limit-1e-7)){y=bottom;continue}
     if(rows.length===available+1&&available>=3)available--;
     let count=Math.min(rows.length,available),start=pos;
     for(let k=0;k<count;k++){assert(original.slice(pos,pos+rows[k].length)===rows[k],'줄배치 문자 순서 변경');pos+=rows[k].length;if(original[pos]==='\n')pos++}
     assert(pos>start||!original.length,'줄배치 진행 실패');
     let data=story?story:emitted?'flow:continued':e.data==='flow:click'?'':e.data;
     out.push({...box,text:original.slice(start,pos),h:Math.max(2,(1.1+(count-1)*e.step)*e.pt*25.4/72+.25),data,group});
     emitted=true;y=pos<original.length?bottom:y+out.at(-1).h+gapFor(i);
   }while(pos<original.length)
   parts.set(i,out)
 }
 // Remap every recognized index record; clone only the body's original
 // format/flow metadata. No rich text ranges or source references allowed.
 const remap=new Map(),items=[];
 for(let i=0;i<d.items.length;i++){let a=merged.has(i)?[]:parts.get(i)??[d.items[i]];remap.set(i,a.map((_,j)=>items.length+j));items.push(...a)}
 assert(items.length<=100000,'개체 한도 초과');
 const indexed=new Set(['GYO_FONT','GYO_BLOCK','GYO_KWORD','GYO_GAP','GYO_TYPO','GYO_SIZED','GYO_FILL_COLUMN','GYO_COLUMN_END','GYO_CELL','GYO_GENOGRAM','GYO_QORD','GYO_QANSWER','GYO_ROLE','GYO_BOOKREF','GYO_TEXT','GYO_TEXT2','GYO_SPARK_CELL']);
 m.other=m.other.flatMap(line=>{let k=line.trimStart().split(/\s+/,1)[0];if(!indexed.has(k))return [line];let match=indexedRecordPattern(k).exec(line);if(!match)return [line];let a=remap.get(Number(match[2]));assert(a,'잘못된 원본 개체 메타데이터');if(!a.length)return [];if(a.length>1&&!['GYO_FONT','GYO_BLOCK','GYO_KWORD','GYO_GAP','GYO_TYPO','GYO_SIZED'].includes(k))bad('분할할 블록의 추가 메타데이터는 원본 엔진 처리가 필요합니다.');return (k==='GYO_GAP'&&gridStoryId(d.items[Number(match[2])])?[a.at(-1)]:a).map(i=>remapIndexedRecord(line,i))});
 d.items=items;
 m.sheets[page]=clone(layout);d.tail=serializeDocumentMeta(d,m);let output=openGyo(serializeGyo(d));sameNotes(anchored,separateGridNotes(output));validatePinnedNotes(output,wrap);for(let [id,text]of webStories){assert(canMixedFlow(output,id,gridStoryId)&&output.items.filter(e=>gridStoryId(e)===id).map(e=>e.text).join('')===text,'연속 본문의 원문 또는 편집 상태가 달라져 취소했습니다.')}return output
}
export function insertLowerText(source,page,text,{wrap,pt=11.5}={}){
 const d=openGyo(serializeGyo(source)),m=readDocumentMeta(d),layout=m.sheets[page]??m.layout,frame=lowerFrame(layout),anchored=separateGridNotes(d,page);
 assert(!m.exam&&frame,'여러 단 위쪽과 전폭 하단이 있는 잡지형 쪽을 선택하세요.');
 assert(typeof wrap==='function'&&typeof text==='string'&&text.trim()&&!/[\uE001-\uF8FF]/.test(text),'본문 입력 및 실측 줄배치 필요');
 assert(!d.items.some(e=>e.page===page&&(/^(cover:|toc:)/.test(e.data))),'고정 서식에는 삽입하지 않습니다.');
 let y=frame.y;
 for(let e of d.items)if(e.page===page&&e.y>=frame.y-.01&&e.w>0)y=Math.max(y,e.y+e.h+layout.gap)
 const e=makeItem({page,x:frame.x,y,w:frame.w,pt,idx:-3,text}),rows=wrap(e,-1,d);
 assert(rows.join('')===text.replace(/[\r\n]/g,''),'원문 손상');
 e.h=(1.1+Math.max(0,rows.length-1)*e.step)*pt*25.4/72+.25;
 assert(e.y+e.h<=Math.min(frame.b,noteFloor(d,m,page,layout,wrap))+.01,'하단에 쓸 공간이 부족합니다. 각주 영역과 구획을 확인하세요.');
 const i=d.items.length;d.items.push(e);d.tail+='\nGYO_KWORD '+i+'\n';let output=openGyo(serializeGyo(d));sameNotes(anchored,separateGridNotes(output));validatePinnedNotes(output,wrap);return output;
}
// R54.5 stores already-materialized coordinates: export uses pages and
// objects, never reflow again. Output-only projection removes grid plan
// metadata after validation, retaining actual coordinates and orientations.
// Bounded direct side-by-side: exactly two independent ordinary writing blocks.
// One ordinary independent story and a single safe visual unit; translate visual
// geometry only. A group is eligible only if all members are plain vector/image
// primitives on this page and no indexed semantic model is attached.
export function mixedSideInfo(d,page){
 try{const m=readDocumentMeta(d),p=m.sheets[page]??m.layout,all=d.items.map((e,i)=>({e,i})).filter(x=>x.e.page===page);if(d.meta.rows.some(r=>!['GYO_FOLIO','GYO_LAYOUT','GYO_LAYOUT_H','GYO_SHEET','GYO_SHEET_H','GYO_GRID','GYO_BLOCK','GYO_SIZED'].includes(r.k)))return null;
 const bs=all.filter(({e,i})=>e.kind===0&&!e.type&&!e.group&&e.text.trim()&&/^webflow:v1:/.test(e.data)&&d.items.filter(x=>x.data===e.data).length===1&&!d.meta.objectMap.get(i)?.size);if(bs.length!==1)return null;const bi=bs[0].i,body=bs[0].e,visual=all.filter(x=>x.i!==bi);if(!visual.length||visual.length>20)return null;const g=visual[0].e.group;
 if(visual.length>1&&(!g||visual.some(({e})=>e.group!==g))||g&&d.items.some(e=>e.group===g&&e.page!==page))return null;
 if(!visual.every(({e,i})=>[1,2,3,4,5,6,7,8].includes(e.kind)&&!e.type&&e.w>=0&&e.h>=0&&(!e.data||e.kind===5&&/^\d+$/.test(e.data)&&d.images[Number(e.data)-1]||e.data.startsWith('basic-shape:'))&&itemBlock(d,i)>=-1&&itemBlock(d,i)<=0||e.kind===5&&!e.type&&/^\d+$/.test(e.data)&&d.images[Number(e.data)-1]&&itemBlock(d,i)===-31))return null;
 for(let {e,i} of visual)for(let k of (d.meta.objectMap.get(i)?.keys()??[]))if(!['GYO_BLOCK','GYO_SIZED'].includes(k))return null;
 let l=Math.min(...visual.map(({e})=>e.x)),r=Math.max(...visual.map(({e})=>e.x+e.w)),top=Math.min(...visual.map(({e})=>e.y)),bottom=Math.max(...visual.map(({e})=>e.y+e.h)),box={x:l,y:top,w:r-l,h:bottom-top};if(box.w<1||box.h<1)return null;
 const f=frames(p);if(f.length===1&&!p.regions.length&&p.columns===1){if(Math.min(r,body.x+body.w)>Math.max(l,body.x)+.1&&Math.min(bottom,body.y+body.h)>Math.max(top,body.y)+.1)return null;return {p,bi,visual:visual.map(x=>x.i),box,mode:'single'}}
 if(f.length!==2||f.some(q=>q.r!==0))return null;let bc=f.findIndex(q=>Math.abs(body.x-q.x)<.5&&Math.abs(body.w-q.w)<.5&&body.y>=q.y-.5&&body.y+body.h<=q.b+.5);if(bc<0)return null;let vf=f[1-bc];if(l<vf.x-.5||r>vf.x+vf.w+.5||top<vf.y-.5||bottom>vf.b+.5)return null;return {p,bi,visual:visual.map(x=>x.i),box,mode:'pair',bodyFirst:bc===0};}catch{return null}
}
export function mixedSideTarget(d,page,a,b){const m=mixedSideInfo(d,page);return !!m&&((a===m.bi&&m.visual.includes(b))||(b===m.bi&&m.visual.includes(a)))}
function layoutMixed(source,page,info,p,bodyFirst,stack,measure,build){
 const d=openGyo(serializeGyo(source)),m=readDocumentMeta(d),width=dims(p).w-p.left-p.right,height=dims(p).h-p.top-p.bottom,b=info.box;
 if(build){p.columns=1;if(stack)p.regions=[];else{let usable=width-p.gutter,vw=Math.max(usable/2,b.w+2),bw=usable-vw;assert(bw>=28&&vw>=28,'그림 또는 도형의 너비가 너무 큽니다. 자유 배치에서 크기를 조정하세요.');p.regions=[{end:1,gutter:p.gutter,weights:bodyFirst?[bw,vw]:[vw,bw]}]}}
 finish(p);let f=frames(p);assert(stack?f.length===1:f.length===2&&f.every(x=>x.r===0),'일반 본문과 그림·도형의 배치는 1단 또는 2단만 지원합니다.');let bf=stack?f[0]:f[bodyFirst?0:1],vf=stack?f[0]:f[bodyFirst?1:0];assert(b.w<=vf.w-.5&&b.h<=vf.b-vf.y-.5,'그림 또는 도형이 구역에 들어가지 않습니다.');
 let q={...d.items[info.bi],x:bf.x,y:bf.y,w:bf.w};q.h=measure(q);assert(Number.isFinite(q.h)&&q.h>0,'본문 높이를 확인하세요.');let vy=vf.y,vx=stack?vf.x:vf.x+(vf.w-b.w)/2;if(stack){if(bodyFirst)vy=q.y+q.h+p.gap;else q.y=vy+b.h+p.gap}assert(q.y+q.h<=bf.b-.3&&vy+b.h<=vf.b-.3,'본문 또는 그림이 용지 높이를 넘어갑니다.');d.items[info.bi]=q;for(let i of info.visual){let e=d.items[i];d.items[i]={...e,x:e.x+vx-b.x,y:e.y+vy-b.y}}m.sheets[page]=p;d.tail=serializeDocumentMeta(d,m);return openGyo(serializeGyo(d));
}

// Native SideDrop equivalent for a populated ordinary writing page.
// Every independent story remains group 0, mapped by its stable data id.
// Safe independent ordinary writing stories + unlinked static visuals.
// Each compound visual uses one logical unit with native coordinates retained.
export function populatedMixed(d,page){
 try{const m=readDocumentMeta(d),p=m.sheets[page]??m.layout,all=d.items.map((e,i)=>({e,i})).filter(x=>x.e.page===page),counts=new Map();
 if(all.length<3||all.length>250||d.meta.rows.some(r=>!['GYO_FOLIO','GYO_LAYOUT','GYO_LAYOUT_H','GYO_SHEET','GYO_SHEET_H','GYO_GRID','GYO_BLOCK','GYO_SIZED'].includes(r.k)))return null;
 for(let e of d.items)if(/^webflow:v1:/.test(e.data||''))counts.set(e.data,(counts.get(e.data)||0)+1);
 let units=new Map(),byIndex=new Map(),groups=new Map(),body=0,art=0;
 for(let {e,i} of all){const obj=d.meta.objectMap.get(i),isBody=e.kind===0&&!e.type&&!e.group&&e.text.trim()&&/^webflow:v1:/.test(e.data)&&counts.get(e.data)===1&&!obj?.size;
  if(isBody){units.set(i,{ids:[i],body:true,box:{x:e.x,y:e.y,w:e.w,h:e.h}});byIndex.set(i,i);body++;continue}
  const k=itemBlock(d,i),raw=(e.kind>=1&&e.kind<=8&&!e.type&&e.w>=0&&e.h>=0&&(!e.data||e.kind===5&&/^\d+$/.test(e.data)&&d.images[Number(e.data)-1]||e.data.startsWith('basic-shape:'))&&k>=-1&&k<=0)||(e.kind===5&&!e.type&&/^\d+$/.test(e.data)&&d.images[Number(e.data)-1]&&k===-31)||(e.kind===0&&!e.type&&e.group>0&&!e.data&&k>=-1&&k<=0);
  if(!raw||[...(obj?.keys()??[])].some(k=>!['GYO_BLOCK','GYO_SIZED'].includes(k)))return null;
  if(e.group&&d.items.some(x=>x.group===e.group&&x.page!==page))return null;let key=e.group?groups.get(e.group):null;if(key===undefined||key===null){key=i;if(e.group)groups.set(e.group,i);units.set(i,{ids:[],body:false,box:null});art++}let u=units.get(key);u.ids.push(i);byIndex.set(i,key);let b=u.box,l=e.x,r=e.x+e.w,t=e.y,bt=e.y+e.h;if(b){l=Math.min(l,b.x);r=Math.max(r,b.x+b.w);t=Math.min(t,b.y);bt=Math.max(bt,b.y+b.h)}u.box={x:l,y:t,w:r-l,h:bt-t};
 }
 if(!body||!art||units.size<3||[...units.values()].some(u=>!u.body&&(u.box.w<.1||u.box.h<.1||u.ids.length>40)))return null;
 const f=frames(p),rs=regions(p),rows=rs.map((r,j)=>({cells:r.weights.map(()=>[]),weights:r.weights.slice(),gutter:r.gutter,want:f.find(x=>x.r===j).b-f.find(x=>x.r===j).y}));
 for(let [i,u] of units){let e=u.box;const hit=f.find(q=>e.x>=q.x-.5&&e.x+e.w<=q.x+q.w+.5&&e.y>=q.y-.5&&e.y+e.h<=q.b+.5&&(!u.body||Math.abs(e.x-q.x)<.5&&Math.abs(e.w-q.w)<.5));if(!hit)return null;rows[hit.r].cells[hit.c].push(i)}
 for(let r of rows)for(let c of r.cells){c.sort((a,b)=>units.get(a).box.y-units.get(b).box.y);if(c.some((i,k)=>k&&units.get(c[k-1]).box.y+units.get(c[k-1]).box.h>units.get(i).box.y+.2))return null}
 return {p,rows,units,byIndex,ids:all.map(x=>x.i),unitIds:[...units.keys()]};
 }catch{return null}
}
function mixedUnitGeometry(doc,info,i,w,measure){let u=info.units.get(i);if(u.body){let q={...doc.items[i],w};let h=measure(q);assert(Number.isFinite(h)&&h>0,'본문 높이를 확인하세요.');return h}assert(w>=u.box.w+.5,'그림·도형의 원래 크기가 현재 단보다 큽니다. 자유 배치에서 크기를 조정하세요.');return Math.max(.25,u.box.h)}
function mixedWeights(row,width,info){let available=width-(row.cells.length-1)*row.gutter,min=row.cells.map(cell=>Math.max(28,...cell.map(i=>{let u=info.units.get(i);return u.body?28:u.box.w+1})));assert(min.reduce((a,b)=>a+b,0)<=available+.001,'본문과 그림·도형을 함께 넣을 단 너비가 부족합니다.');let sum=row.weights.reduce((a,b)=>a+b,0),want=row.weights.map(x=>x*available/sum);for(let j=0;j<want.length;j++)if(want[j]<min[j]){let lack=min[j]-want[j];want[j]=min[j];let excess=want.map((x,k)=>k===j?0:Math.max(0,x-min[k])),total=excess.reduce((a,b)=>a+b,0);assert(total>=lack-.001,'그림 크기를 유지할 단 너비가 부족합니다.');for(let k=0;k<want.length;k++)if(excess[k])want[k]-=lack*excess[k]/total}return want}
function layoutPopulatedMixed(source,page,info,rows,p,measure,build=true,selected=-1){
 const d=openGyo(serializeGyo(source)),m=readDocumentMeta(d),original=[...info.ids].sort((a,b)=>a-b),uIds=rows.flatMap(r=>r.cells.flat());assert(uIds.length===info.unitIds.length&&new Set(uIds).size===uIds.length&&uIds.every(i=>info.units.has(i)),'개체 순서를 보존할 수 없습니다.');assert(rows.length&&rows.length<=8&&rows.every(r=>r.cells.length&&r.cells.length<=3),'최대 8구역, 각 구역 3단까지 배치할 수 있습니다.');let dim=dims(p),width=dim.w-p.left-p.right,high=dim.h-p.top-p.bottom;
 if(build){p.columns=1;for(let row of rows)row.weights=mixedWeights(row,width,info);if(rows.length===1&&rows[0].cells.length===1)p.regions=[];else{let need=rows.map(row=>Math.max(22.01,...row.cells.map((cell,j)=>cell.reduce((h,i,k)=>h+mixedUnitGeometry(d,info,i,row.weights[j],measure)+(k?p.gap:0),0)+.6)));let sum=need.reduce((a,b)=>a+b,0);assert(sum<=high+.0001,'현재 페이지 높이에 맞지 않습니다. 여백이나 구역 높이를 조정하세요.');let spare=high-sum,extra=rows.map((r,j)=>Math.max(0,r.want-need[j])),total=extra.reduce((a,b)=>a+b,0),h=need.map((v,j)=>v+(total?Math.min(spare,total)*extra[j]/total:0));h[h.length-1]+=high-h.reduce((a,b)=>a+b,0);let y=0;p.regions=rows.map((r,j)=>({end:j===rows.length-1?1:(y+=h[j])/high,gutter:r.gutter,weights:r.weights.slice()}))}}
 finish(p);let fs=frames(p),next=[];assert(fs.length===rows.reduce((n,r)=>n+r.cells.length,0),'구역 연결을 보존할 수 없습니다.');for(let r=0;r<rows.length;r++)for(let c=0;c<rows[r].cells.length;c++){let f=fs.find(x=>x.r===r&&x.c===c),y=f.y;for(let i of rows[r].cells[c]){let u=info.units.get(i),h=mixedUnitGeometry(d,info,i,f.w,measure);assert(y+h<=f.b-.3,'본문 또는 그림이 구역 높이를 넘어갑니다.');if(u.body)next.push({old:i,e:{...d.items[i],x:f.x,y,w:f.w,h}});else{let x=f.x+(f.w-u.box.w)/2;for(let old of u.ids){let e=d.items[old];next.push({old,e:{...e,x:e.x+x-u.box.x,y:e.y+y-u.box.y}})}}y+=h+p.gap}}
 const mapping=new Map();for(let j=0;j<original.length;j++){let n=next[j];mapping.set(n.old,original[j]);d.items[original[j]]=n.e}m.other=m.other.map(line=>{let k=line.trimStart().split(/\s+/,1)[0];if(!['GYO_BLOCK','GYO_SIZED'].includes(k))return line;let mt=indexedRecordPattern(k).exec(line);return mt&&mapping.has(+mt[2])?remapIndexedRecord(line,mapping.get(+mt[2])):line});m.sheets[page]=p;d.tail=serializeDocumentMeta(d,m);let output=openGyo(serializeGyo(d));if(mapping.has(selected))Object.defineProperty(output,'sideSelection',{value:mapping.get(selected),enumerable:false});return output;
}
function movePopulatedMixed(source,page,a,b,side,measure,info){let selected=a;a=info.byIndex.get(a);b=info.byIndex.get(b);assert(a!==b&&info.units.has(a)&&info.units.has(b)&&['left','right','above','below'].includes(side),'다른 개체를 선택하세요.');let rows=clone(info.rows),p=clone(info.p);for(let r of rows){let j=r.cells.findIndex(c=>c.includes(a));if(j<0)continue;r.cells[j]=r.cells[j].filter(i=>i!==a);if(!r.cells[j].length){r.cells.splice(j,1);r.weights.splice(j,1)}break}rows=rows.filter(r=>r.cells.length);let ri=rows.findIndex(r=>r.cells.some(c=>c.includes(b))),row=rows[ri],ci=row.cells.findIndex(c=>c.includes(b)),at=row.cells[ci].indexOf(b),stack=['above','below'].includes(side);let one=(a,want=0)=>({cells:[a],weights:[1],gutter:row.gutter,want});
 if(stack){if(row.cells.length===1)row.cells[0].splice(at+(side==='below'?1:0),0,a);else rows.splice(ri+(side==='below'?1:0),0,one([a]));}
 else if(row.cells.length===1){let cell=row.cells[0],prior=cell.slice(0,at),later=cell.slice(at+1),pair={cells:side==='left'?[[a],[b]]:[[b],[a]],weights:[1,1],gutter:row.gutter,want:0};let split=[...(prior.length?[one(prior)]:[]),pair,...(later.length?[one(later,row.want)]:[])];if(!later.length)pair.want=row.want;rows.splice(ri,1,...split)}
 else{assert(row.cells.length<3,'이 구역에는 이미 세 단이 있습니다.');let j=ci+(side==='right'?1:0),sum=row.weights.reduce((a,b)=>a+b,0);row.weights=row.weights.map(v=>v/sum*row.cells.length);row.cells.splice(j,0,[a]);row.weights.splice(j,0,1)}
 let merged=[];for(let r of rows){let q=merged.at(-1);if(q&&q.cells.length===1&&q.cells[0].length&&r.cells.length===1&&r.cells[0].length){q.cells[0].push(...r.cells[0]);q.want+=r.want}else merged.push(r)}return layoutPopulatedMixed(source,page,info,merged,p,measure,true,selected)
}

function multiRows(d,page){
 try{const m=readDocumentMeta(d),p=m.sheets[page]??m.layout,all=d.items.map((e,i)=>({e,i})).filter(x=>x.e.page===page);
 if(all.length<4||all.length>250||d.meta.rows.some(r=>!['GYO_FOLIO','GYO_LAYOUT','GYO_LAYOUT_H','GYO_SHEET','GYO_SHEET_H','GYO_GRID'].includes(r.k)))return null;
 const counts=new Map();for(let e of d.items)if(/^webflow:v1:/.test(e.data||''))counts.set(e.data,(counts.get(e.data)||0)+1);
 if(!all.every(({e,i})=>e.kind===0&&!e.type&&!e.group&&e.text.trim()&&/^webflow:v1:/.test(e.data)&&counts.get(e.data)===1&&!d.meta.objectMap.get(i)?.size))return null;
 const f=frames(p),rs=regions(p),rows=rs.map((r,j)=>({cells:r.weights.map(()=>[]),weights:r.weights.slice(),gutter:r.gutter,want:f.find(x=>x.r===j).b-f.find(x=>x.r===j).y}));
 for(let {e,i} of all){const hit=f.find(q=>Math.abs(e.x-q.x)<.5&&Math.abs(e.w-q.w)<.5&&e.y>=q.y-.5&&e.y+e.h<=q.b+.5);if(!hit)return null;rows[hit.r].cells[hit.c].push(i)}
 for(let row of rows)for(let c of row.cells){c.sort((a,b)=>d.items[a].y-d.items[b].y);if(c.some((i,k)=>k&&d.items[c[k-1]].y+d.items[c[k-1]].h>d.items[i].y+.2))return null}
 return {p,rows,ids:all.map(x=>x.i)};
 }catch{return null}
}
function layoutMulti(source,page,info,rows,p,measure,build=true){
 const d=openGyo(serializeGyo(source)),m=readDocumentMeta(d);assert(rows.length&&rows.length<=8&&rows.every(r=>r.cells.length&&r.cells.length<=3),'최대 8구역, 각 구역 3단까지 배치할 수 있습니다.');
 let ids=rows.flatMap(r=>r.cells.flat()),original=[...info.ids].sort((a,b)=>a-b);assert(ids.length===original.length&&[...ids].sort((a,b)=>a-b).every((i,j)=>i===original[j]),'본문 순서를 보존할 수 없습니다.');
 const dim=dims(p),usable=dim.w-p.left-p.right,high=dim.h-p.top-p.bottom;
 const rheight=(row)=>{let w=(usable-(row.cells.length-1)*row.gutter),sum=row.weights.reduce((a,b)=>a+b,0);assert(w>=28*row.cells.length&&sum>0&&row.weights.every(v=>v>0),'단 너비가 부족합니다.');return Math.max(22.01,...row.cells.map((cell,j)=>{let cw=w*row.weights[j]/sum;assert(cw>=28-.001,'최소 단 너비는 28mm입니다.');return cell.reduce((h,i,k)=>{let n=measure({...d.items[i],w:cw});assert(Number.isFinite(n)&&n>0,'본문 높이를 확인하세요.');return h+n+(k?p.gap:0)},0)+.6}))};
 if(build){p.columns=1;if(rows.length===1&&rows[0].cells.length===1)p.regions=[];else {let need=rows.map(rheight),sum=need.reduce((a,b)=>a+b,0);assert(sum<=high+.0001,'현재 페이지 높이에 맞지 않습니다. 여백이나 구역 높이를 조정하세요.');let spare=high-sum,extra=rows.map((r,j)=>Math.max(0,r.want-need[j])),total=extra.reduce((a,b)=>a+b,0),h=need.map((v,j)=>v+(total?Math.min(spare,total)*extra[j]/total:0));h[h.length-1]+=high-h.reduce((a,b)=>a+b,0);let y=0;p.regions=rows.map((r,j)=>({end:j===rows.length-1?1:(y+=h[j])/high,gutter:r.gutter,weights:r.weights.slice()}))}}
 finish(p);let f=frames(p);assert(f.length===rows.reduce((n,r)=>n+r.cells.length,0),'구역 또는 단 연결을 보존할 수 없습니다.');let next=[];
 for(let r=0;r<rows.length;r++)for(let c=0;c<rows[r].cells.length;c++){let fr=f.find(q=>q.r===r&&q.c===c);assert(fr,'잘못된 구역 배치');let y=fr.y;for(let i of rows[r].cells[c]){let q={...d.items[i],x:fr.x,y,w:fr.w};q.h=measure(q);assert(Number.isFinite(q.h)&&q.h>0&&q.y+q.h<=fr.b-.3,'본문이 현재 구역의 높이를 넘어갑니다. 구역 크기를 조정하세요.');next.push(q);y+=q.h+p.gap}}
 // Reorder only this page's known independent story slots. Other pages and
 // original object metadata remain byte-for-byte untouched.
 for(let j=0;j<original.length;j++)d.items[original[j]]=next[j];m.sheets[page]=p;d.tail=serializeDocumentMeta(d,m);return openGyo(serializeGyo(d));
}
function relocateMulti(source,page,a,b,side,measure,info){
 assert(a!==b&&info.ids.includes(a)&&info.ids.includes(b)&&['left','right','above','below'].includes(side),'본문을 다른 위치에 놓으세요.');let rows=clone(info.rows),p=clone(info.p),take=null;
 // Remove source; drop only a column which was occupied solely by it, never
 // silently delete other intentional empty user regions.
 for(let row of rows){let ci=row.cells.findIndex(c=>c.includes(a));if(ci<0)continue;row.cells[ci]=row.cells[ci].filter(i=>i!==a);if(!row.cells[ci].length){row.cells.splice(ci,1);row.weights.splice(ci,1)}take=row;break}
 rows=rows.filter(r=>r.cells.length);let ri=rows.findIndex(r=>r.cells.some(c=>c.includes(b)));assert(ri>=0,'대상 본문 위치를 확인하세요.');let row=rows[ri],ci=row.cells.findIndex(c=>c.includes(b)),at=row.cells[ci].indexOf(b),stack=side==='above'||side==='below';
 const one=(arr,want=0)=>({cells:[arr],weights:[1],gutter:row.gutter,want});
 if(stack){if(row.cells.length===1)row.cells[0].splice(at+(side==='below'?1:0),0,a);else rows.splice(ri+(side==='below'?1:0),0,one([a]));}
 else if(row.cells.length===1){let cell=row.cells[0],prior=cell.slice(0,at),later=cell.slice(at+1),pair={cells:side==='left'?[[a],[b]]:[[b],[a]],weights:[1,1],gutter:row.gutter,want:0};let split=[...(prior.length?[one(prior)]:[]),pair,...(later.length?[one(later,row.want)]:[])];if(!later.length)pair.want=row.want;rows.splice(ri,1,...split)}
 else {assert(row.cells.length<3,'이 구역에는 이미 세 단이 있습니다. 위·아래 구역으로 이동하세요.');let j=ci+(side==='right'?1:0),old=row.weights.reduce((x,y)=>x+y,0);row.weights=row.weights.map(v=>v/old*row.cells.length);row.cells.splice(j,0,[a]);row.weights.splice(j,0,1)}
 // Merge adjacent one-column regions unless deliberately empty; the gap is
 // represented by paragraph spacing, not by creating arbitrary blank areas.
 let merged=[];for(let r of rows){let q=merged.at(-1);if(q&&q.cells.length===1&&q.cells[0].length&&r.cells.length===1&&r.cells[0].length){q.cells[0].push(...r.cells[0]);q.want+=r.want}else merged.push(r)}
 return layoutMulti(source,page,info,merged,p,measure,true)
}


function threeRows(d,page){
 try{const m=readDocumentMeta(d),p=m.sheets[page]??m.layout,all=d.items.map((e,i)=>({e,i})).filter(x=>x.e.page===page);if(all.length!==3||['GYO_NOTE','GYO_BOOKREF','GYO_EXAM','GYO_TEACHER_PAGE','GYO_MASTER','GYO_FOOTER'].some(k=>d.meta.keyMap.has(k))||!all.every(({e,i})=>e.kind===0&&!e.type&&!e.group&&e.text.trim()&&/^webflow:v1:/.test(e.data)&&d.items.filter(q=>q.data===e.data).length===1&&!d.meta.objectMap.get(i)?.size))return null;
 if(!p.regions.length&&p.columns===1)return {p,rows:all.sort((a,b)=>a.e.y-b.e.y).map(x=>[x.i]),single:true};
 const f=frames(p),rows=[];for(const frame of f){const hits=all.filter(({e})=>Math.abs(e.x-frame.x)<.5&&Math.abs(e.w-frame.w)<.5&&e.y>=frame.y-.5&&e.y+e.h<=frame.b+.5);if(hits.length!==1)return null;(rows[frame.r]??=[]).push(hits[0].i)}if(rows.flat().length!==3||new Set(rows.flat()).size!==3)return null;return {p,rows,single:false};}catch{return null}
}
function layoutThree(source,page,rows,p,measure,build){
 const d=openGyo(serializeGyo(source)),m=readDocumentMeta(d),extent= (p.landscape?210:297)-p.top-p.bottom;let ordered=rows.flat(),indices=[...ordered].sort((a,b)=>a-b),targets=[];
 if(build){p.columns=1;if(rows.every(r=>r.length===1)){p.regions=[];let f=frames(p)[0],y=f.y;for(let idx of ordered){let q={...d.items[idx],x:f.x,y,w:f.w};q.h=measure(q);assert(Number.isFinite(q.h)&&q.h>0&&y+q.h<=f.b-.3,'본문이 용지 높이를 넘어갑니다.');targets.push(q);y+=q.h+p.gap}}else{let used=0;const widths=dims(p).w-p.left-p.right;let needed=rows.map(r=>Math.max(22,...r.map(i=>{let e=d.items[i],w=(widths-(r.length-1)*p.gutter)/r.length;assert(w>=28,'단 너비가 부족합니다.');return measure({...e,w})+p.gap+1})));assert(needed.every(Number.isFinite)&&needed.reduce((a,b)=>a+b,0)<=extent,'본문이 단의 높이를 넘어갑니다.');p.regions=rows.map((r,j)=>({end:j===rows.length-1?1:(used+=needed[j])/extent,gutter:p.gutter,weights:r.map(()=>1)}))}}
 if(!targets.length){finish(p);let f=frames(p);assert(f.length===3&&rows.every((r,j)=>f.filter(x=>x.r===j).length===r.length),'나란히 배치된 본문의 단 구성을 유지하세요.');for(let j=0;j<rows.length;j++)for(let c=0;c<rows[j].length;c++){let frame=f.find(x=>x.r===j&&x.c===c),e=d.items[rows[j][c]],q={...e,x:frame.x,y:frame.y,w:frame.w};q.h=measure(q);assert(Number.isFinite(q.h)&&q.h>0&&q.y+q.h<=frame.b-.3,'본문이 단의 높이를 넘어갑니다.');targets.push(q)}}
 for(let j=0;j<3;j++)d.items[indices[j]]=targets[j];m.sheets[page]=p;d.tail=serializeDocumentMeta(d,m);return openGyo(serializeGyo(d));
}
function moveThree(source,page,a,b,side,measure,info){let rows=info.rows.map(r=>r.filter(i=>i!==a)).filter(r=>r.length),ri=rows.findIndex(r=>r.includes(b));assert(ri>=0,'본문 위치를 확인하세요.');let r=rows[ri];if(side==='left'||side==='right'){let bi=r.indexOf(b);r.splice(bi+(side==='right'?1:0),0,a)}else rows.splice(ri+(side==='below'?1:0),0,[a]);return layoutThree(source,page,rows,clone(info.p),measure,true)}

export function sidePairMode(d,page,i){
 try{let m=readDocumentMeta(d),p=m.sheets[page]??m.layout,items=d.items.map((e,j)=>({e,j})).filter(x=>x.e.page===page);if(['GYO_NOTE','GYO_BOOKREF','GYO_EXAM','GYO_TEACHER_PAGE','GYO_MASTER','GYO_FOOTER'].some(k=>d.meta.keyMap.has(k))||items.length!==2||!items.some(x=>x.j===i)||!items.every(({e,j})=>e.kind===0&&!e.type&&!e.group&&e.text.trim()&&/^webflow:v1:/.test(e.data)&&d.items.filter(x=>x.data===e.data).length===1&&!d.meta.objectMap.get(j)?.size))return null;
 const f=frames(p);if(f.length===1&&!p.regions.length&&p.columns===1)return 'single';
 if(f.length===2&&f.every(q=>q.r===0)&&items.every(({e})=>f.some(q=>Math.abs(e.x-q.x)<.5&&Math.abs(e.w-q.w)<.5))&&Math.abs(items[0].e.x-items[1].e.x)>1)return 'pair';return null}catch{return null}
}
export const sideBySideEligible=(d,page,i)=>!!populatedMixed(d,page)?.byIndex.has(i)||!!multiRows(d,page)?.ids.includes(i)||((m)=>m&&(i===m.bi||m.visual.includes(i)))(mixedSideInfo(d,page))||!!sidePairMode(d,page,i)||!!threeRows(d,page)?.rows.flat().includes(i);
function layoutSidePair(source,page,order,p,measure){
 const d=openGyo(serializeGyo(source)),m=readDocumentMeta(d);finish(p);const f=frames(p);assert(f.length===1||f.length===2&&f.every(q=>q.r===0),'두 본문의 직접 배치는 1단 또는 2단만 지원합니다.');
 const targets=[],indices=[...order].sort((a,b)=>a-b);let y=f[0].y;
 for(let j=0;j<2;j++){let e=d.items[order[j]],slot=f.length===1?f[0]:f[j],q={...e,x:slot.x,y:f.length===1?y:slot.y,w:slot.w};let h=measure(q);assert(Number.isFinite(h)&&h>0&&q.y+h<=slot.b-.3,'본문이 단의 높이를 넘어갑니다. 내용을 줄이거나 단·구역 설정을 이용하세요.');targets.push({...q,h});y=q.y+h+p.gap}
 for(let j=0;j<2;j++)d.items[indices[j]]=targets[j];
 m.sheets[page]=p;d.tail=serializeDocumentMeta(d,m);return openGyo(serializeGyo(d));
}
export function sideBySidePair(source,page,a,b,side,measure){
 const gen=populatedMixed(source,page);if(gen){assert(typeof measure==='function','본문 높이 측정이 필요합니다.');return movePopulatedMixed(source,page,a,b,side,measure,gen)}
 const mixed=mixedSideInfo(source,page);if(mixed){assert(mixedSideTarget(source,page,a,b)&&['left','right','above','below'].includes(side)&&typeof measure==='function','본문과 독립 그림·도형만 함께 배치할 수 있습니다.');let stack=['above','below'].includes(side),first=['left','above'].includes(side),bodyFirst=(a===mixed.bi)===first;return layoutMixed(source,page,mixed,clone(mixed.p),bodyFirst,stack,measure,true)}
  const populated=multiRows(source,page);if(populated){assert(typeof measure==='function','본문 높이 측정이 필요합니다.');return relocateMulti(source,page,a,b,side,measure,populated)}
  const three=threeRows(source,page);if(three){assert(a!==b&&three.rows.flat().includes(a)&&three.rows.flat().includes(b)&&['left','right','above','below'].includes(side)&&typeof measure==='function','일반 본문의 배치 위치를 확인하세요.');return moveThree(source,page,a,b,side,measure,three)}
 const mode=sidePairMode(source,page,a);assert(a!==b&&['left','right','above','below'].includes(side)&&mode&&sidePairMode(source,page,b)===mode&&typeof measure==='function','두 개의 독립 일반 본문만 같은 쪽에서 나란히 배치할 수 있습니다.');
 const m=readDocumentMeta(source),p=clone(m.sheets[page]??m.layout),stack=side==='above'||side==='below';
 if(stack){assert(mode==='pair','나란히 배치된 두 본문만 1단으로 되돌릴 수 있습니다.');p.regions=[];p.columns=1}else if(mode==='single')p.regions=[{end:1,gutter:p.gutter,weights:[1,1]}];
 return layoutSidePair(source,page,side==='left'||side==='above'?[a,b]:[b,a],p,measure);
}
export function projectGrid(source){
 const d=openGyo(serializeGyo(source)),m=readDocumentMeta(d);
 for(let p of [m.layout,...Object.values(m.sheets)])finish(p);
 for(let e of d.items){const p=m.sheets[e.page]??m.layout,dim=dims(p);assert(e.x>=0&&e.y>=0&&e.x+e.w<=dim.w+.01&&e.y+e.h<=dim.h+.01,'출력 개체가 용지 범위를 벗어났습니다.')}
 for(let p of Object.values(m.sheets))p.regions=[];
 d.tail=serializeDocumentMeta(d,m);return openGyo(serializeGyo(d))
}

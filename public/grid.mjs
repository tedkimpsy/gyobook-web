// R54.5 page_layout.h + GridRegions / GridCanvas geometry.
// Physical millimeters; preview always copies prior layout; mutation on apply only.
import {frames,validateLayout,readDocumentMeta,serializeDocumentMeta} from './document-meta.mjs';
import {indexNotes,printableText,projectNotes} from './notes.mjs';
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
export function applyGrid(source,page,layout,{wrap,isFlow}={}){
 const d=openGyo(serializeGyo(source)),m=readDocumentMeta(d);assert(Number.isInteger(page)&&page>=0&&page<d.pages,'Invalid page');finish(layout);
 assert(!(m.exam||Object.keys(m.teacher).length),'시험지는 정해진 시험지 레이아웃을 사용합니다.');
 assert(!d.items.some(e=>e.page===page&&(/^(cover:|toc:)/.test(e.data))),'고정 표지·목차는 임의 재배치하지 않습니다.');
 const anchored=separateGridNotes(d,page);assert(!m.other.some(e=>/^\s*GYO_(?:TEXT2?|BOOKREF|QANSWER|ROLE|SPARK_CELL|NOTE)\b/.test(e)),'범위가 연결된 문서에는 원본 BookFlow 범위 변환이 필요합니다.');
 const old=m.sheets[page]??m.layout,nextFrames=frames(layout),noteRefs=indexNotes(d,m),hasLocalNotes=anchored.some(n=>n.page===page);if(hasLocalNotes)assert(['landscape','left','right','top','bottom'].every(k=>old[k]===layout[k]),'각주가 연결된 쪽의 용지와 여백은 그대로 유지합니다.');const anchorItems=new Set(noteRefs.order.filter(n=>n.page===page).map(n=>n.index)),anchorGroups=new Set([...anchorItems].map(i=>d.items[i].group).filter(Boolean)),floor=noteFloor(d,m,page,layout,wrap);const baseFlow=isFlow??((e,i)=>!e.kind&&!e.type&&(e.idx===-3||e.data.startsWith('flow:')||itemBlock(d,i)===1));const flow=(e,i)=>!anchorItems.has(i)&&!anchorGroups.has(e.group)&&baseFlow(e,i);
 const selected=d.items.map((e,i)=>({e,i})).filter(({e})=>e.page===page);
 const moving=selected.filter(({e,i})=>flow(e,i));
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
   let original=e.text.replaceAll('\r',''),pos=0,emitted=false,out=[],group=e.group||++maxGroup;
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
     let data=emitted?'flow:continued':e.data==='flow:click'?'':e.data;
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
 m.other=m.other.flatMap(line=>{let k=line.trimStart().split(/\s+/,1)[0];if(!indexed.has(k))return [line];let match=indexedRecordPattern(k).exec(line);if(!match)return [line];let a=remap.get(Number(match[2]));assert(a,'잘못된 원본 개체 메타데이터');if(!a.length)return [];if(a.length>1&&!['GYO_FONT','GYO_BLOCK','GYO_KWORD','GYO_GAP','GYO_TYPO','GYO_SIZED'].includes(k))bad('분할할 블록의 추가 메타데이터는 원본 엔진 처리가 필요합니다.');return a.map(i=>remapIndexedRecord(line,i))});
 d.items=items;
 m.sheets[page]=clone(layout);d.tail=serializeDocumentMeta(d,m);let output=openGyo(serializeGyo(d));sameNotes(anchored,separateGridNotes(output));validatePinnedNotes(output,wrap);return output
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
export function projectGrid(source){
 const d=openGyo(serializeGyo(source)),m=readDocumentMeta(d);
 for(let p of [m.layout,...Object.values(m.sheets)])finish(p);
 for(let e of d.items){const p=m.sheets[e.page]??m.layout,dim=dims(p);assert(e.x>=0&&e.y>=0&&e.x+e.w<=dim.w+.01&&e.y+e.h<=dim.h+.01,'출력 개체가 용지 범위를 벗어났습니다.')}
 for(let p of Object.values(m.sheets))p.regions=[];
 d.tail=serializeDocumentMeta(d,m);return openGyo(serializeGyo(d))
}

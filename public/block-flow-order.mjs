import {openGyo,serializeGyo,tailInfo,itemBlock,itemMeta,remapIndexedRecord,dimensions,unknownMetadataMessage} from './gyo.mjs';
import {classifyExport} from './export-policy.mjs';
import {readDocumentMeta,frames} from './document-meta.mjs';
import {nativeGapValue} from './structured-gap.mjs';
import * as objectOps from './object-ops.mjs';
const EPS=.02,fail=m=>{throw Error(m)},clone=d=>openGyo(serializeGyo(d));
const indexed=e=>Number.isInteger(e.id);
const protectedItem=/^(?:cover:|toc:|worksheet:|flow:continued|GRID680\/COVER$)/;
const unsafeKeys=['GYO_QORD','GYO_QANSWER','GYO_BOOKREF','GYO_COLUMN_END'];
const scopedGuard=d=>!unknownMetadataMessage(d)&&!classifyExport(d).restricted&&!['GYO_NOTE','GYO_BOOKREF','GYO_EXAM','GYO_TEACHER_PAGE'].some(k=>d.meta.keyMap.has(k));
const body=e=>e.kind===0&&!e.group&&!e.type&&!!e.text.trim()&&(/^(?:webflow:v1:|heading:h[1-4]$|flow:page(?:$|:list:)|flow:click$)/.test(e.data||'')||e.idx===-3&&!e.data);
const sid=e=>/^webflow:v1:/.test(e.data||'');
function box(d,ids){let b=objectOps.bounds(d,ids);if(b.h<.3){b.t-=.15;b.b+=.15;b.h=b.b-b.t}return b}
function disallow(d,i){let e=d.items[i],m=d.meta.objectMap.get(i);return protectedItem.test(e.data||'')||e.idx===-16010||e.idx===-16011||unsafeKeys.some(k=>m?.has(k))||!e.kind&&/[\uE001-\uF8FF]/.test(e.text)||m?.get('GYO_BLOCK')?.trim().split(/\s+/)[3]==='1'}
function peers(d,i){let e=d.items[i];return e.group>0?d.items.map((q,j)=>q.group===e.group?j:-1).filter(j=>j>=0):[i]}
function verifiedUnit(d,i,counts,groups){const e=d.items[i],ids=e.group?(groups.get(e.group)??[]):[i],kind=itemBlock(d,i);
 if(!e||ids.some(j=>d.items[j].page!==e.page||disallow(d,j)||itemBlock(d,j)!==kind))return null;
 if(kind>0){if(sid(e)&&counts.get(e.data)!==1)return null;return {ids,kind,body:ids.length===1&&body(e)}};
 if(kind===0&&ids.length===1&&body(e)&&(!sid(e)||counts.get(e.data)===1)&&!itemMeta(d,i,'GYO_SIZED'))return {ids,kind,body:true};
 if(kind===0&&ids.length===1&&e.kind===3&&!e.type&&!e.data)return {ids,kind,body:false};
 return null
}
function makePlan(d){if(!scopedGuard(d))return null;let meta=readDocumentMeta(d),counts=new Map(),groups=new Map(),pageLists=new Map();for(let [i,e] of d.items.entries()){if(sid(e))counts.set(e.data,(counts.get(e.data)||0)+1);if(e.group){if(!groups.has(e.group))groups.set(e.group,[]);groups.get(e.group).push(i)}if(!pageLists.has(e.page))pageLists.set(e.page,[]);pageLists.get(e.page).push(i)}return {meta,counts,groups,pageLists,cache:new Map()}}
let prior,stored;
function context(d){if(prior!==d){prior=d;try{stored=makePlan(d)}catch{stored=null}}return stored}
export function clearBlockPlan(){prior=null;stored=null}
function pagePlan(d,pg,ctx){if(ctx.cache.has(pg))return ctx.cache.get(pg);let p=ctx.meta.sheets[pg]??ctx.meta.layout,ff=frames(p),slots=ff.map((f,id)=>({f,id,units:[],fixed:[]})),byIndex=new Map(),fixed=[],seen=new Set();
 for(let i of ctx.pageLists.get(pg)??[]){if(seen.has(i))continue;let e=d.items[i],ids=e.group?(ctx.groups.get(e.group)??[]).filter(j=>d.items[j].page===pg):[i];ids.forEach(j=>seen.add(j));let b=box(d,ids),unit=verifiedUnit(d,i,ctx.counts,ctx.groups),slot=slots.find(s=>b.l>=s.f.x-.08&&b.r<=s.f.x+s.f.w+.08&&b.t>=s.f.y-.08&&b.b<=s.f.b+.08);
  // Legacy/native fixed objects are obstacles, never reshaped or absorbed.
  if(!unit||!slot){fixed.push(b);continue}
  let gap=Number(itemMeta(d,i,'GYO_GAP')?.trim().split(/\s+/).at(-1));if(!(gap>=0&&gap<=30))gap=nativeGapValue(d,i,p);
  let u={...unit,i,page:pg,frame:slot.id,b,gap};slot.units.push(u);for(let j of u.ids)byIndex.set(j,u)
 }
 for(let s of slots){s.units.sort((a,b)=>a.b.t-b.b.t||a.b.l-b.b.l||a.i-b.i);s.fixed=fixed.filter(b=>b.r>s.f.x+EPS&&b.l<s.f.x+s.f.w-EPS&&b.b>s.f.y&&b.t<s.f.b).sort((a,b)=>a.t-b.t);s.invalid=s.units.some((u,j)=>j&&u.b.t<s.units[j-1].b.b-EPS)||s.units.some(u=>s.fixed.some(b=>u.b.l<b.r-EPS&&u.b.r>b.l+EPS&&u.b.t<b.b-EPS&&u.b.b>b.t+EPS));}
 let v={p,slots,byIndex};ctx.cache.set(pg,v);return v
}
export function writingBlock(d,i){try{let e=d.items[i],ctx=context(d);if(!e||!ctx)return null;let p=pagePlan(d,e.page,ctx),u=p.byIndex.get(i);return u&&!p.slots[u.frame].invalid?u:null}catch{return null}}
export function writingBlockDrop(d,pg,x,y,index,append=false){try{let u=writingBlock(d,index),ctx=context(d);if(!u||!Number.isInteger(pg)||pg<0||pg>=d.pages)return null;let p=pagePlan(d,pg,ctx),s=append?p.slots.at(-1):p.slots.find(s=>x>=s.f.x-.1&&x<=s.f.x+s.f.w+.1&&y>=s.f.y-.1&&y<=s.f.b+.1);if(!s||s.invalid||u.b.w>s.f.w+.03&&!u.body)return null;let a=s.units.filter(v=>v!==u),at=append?a.length:a.findIndex(v=>y<(v.b.t+v.b.b)*.5);if(at<0)at=a.length;
 let edge=at<a.length?a[at].b.t-2:at?a.at(-1).b.b+1.5:s.f.y;return {pg,frame:s.id,at,x:s.f.x,y:Math.max(s.f.y,Math.min(s.f.b,edge)),w:s.f.w}
}catch{return null}}
export function adjacentWritingBlock(d,i,step){try{let u=writingBlock(d,i),ctx=context(d);if(!u)return null;let pg=u.page,fi=u.frame,p=pagePlan(d,pg,ctx),s=p.slots[fi],a=s.units.indexOf(u)+step;if(a>=0&&a<s.units.length)return s.units[a];
 for(let z=0;z<d.pages*24;z++){fi+=step;if(fi<0){if(--pg<0)return null;p=pagePlan(d,pg,ctx);fi=p.slots.length-1}else if(fi>=p.slots.length){if(++pg>=d.pages)return null;p=pagePlan(d,pg,ctx);fi=0}let v=p.slots[fi];if(v.units.length)return step<0?v.units.at(-1):v.units[0]}return null
}catch{return null}}
export function moveWritingBlock(d,index,drop,measure){
 let ctx=context(d),u=writingBlock(d,index);if(!u||!drop||!ctx)fail('이 블록은 연결된 원본이므로 개별 이동할 수 없습니다.');
 const a=pagePlan(d,u.page,ctx).slots[u.frame],z=pagePlan(d,drop.pg,ctx).slots[drop.frame];if(!z||a.invalid||z.invalid)fail('겹치는 블록이나 연결된 요소가 있는 단은 안전하게 이동할 수 없습니다.');
 const same=u.page===drop.pg&&u.frame===drop.frame,aa=a.units.filter(q=>q!==u),zz=same?aa:[...z.units];if(drop.at<0||drop.at>zz.length)fail('놓을 위치를 확인하세요.');zz.splice(drop.at,0,u);if(same&&zz.every((v,i)=>v===a.units[i]))return {doc:d,index:u.i,page:u.page,changed:false};
 let shifts=new Map(),ordered=[],assignments=same?[{slot:a,units:zz,pg:u.page}]:[{slot:a,units:aa,pg:u.page},{slot:z,units:zz,pg:drop.pg}];assignments.sort((x,y)=>x.pg-y.pg||x.slot.id-y.slot.id);
 for(let {slot,units,pg} of assignments){let f=slot.f,y=slot.units[0]?.b.t??f.y;y=Math.max(f.y,Math.min(f.b,y));for(let q of units){let box=q.b,width=box.w,height=box.h,x=f.x;let bodyResize=q.body&&Math.abs(q.b.w-f.w)>.02;
   if(bodyResize){let old=d.items[q.i];if(q.ids.length!==1||itemMeta(d,q.i,'GYO_TEXT')||itemMeta(d,q.i,'GYO_TEXT2'))fail('서식이 있는 문단은 같은 너비의 단에만 옮길 수 있습니다.');width=f.w;height=measure({...old,w:width},q.i);if(!Number.isFinite(height)||height<=0)fail('문단 높이를 확인하세요.')}
   if(width>f.w+.01)fail('기존 그림이나 도해가 대상 단보다 넓습니다. 더 넓은 단 또는 자유 배치에서 이동하세요.');if(!q.body)x=q.page===pg&&q.frame===slot.id?box.l:f.x+(f.w-width)*.5;
   for(let obstacle of slot.fixed)if(y<obstacle.b+q.gap-EPS&&y+height>obstacle.t-EPS)y=Math.max(y,obstacle.b+q.gap);
   if(y+height>f.b+.001)fail('대상 단에 블록 전체를 넣을 공간이 부족합니다.');
   for(let old of q.ids){let e=d.items[old],v={...e,page:pg,x:e.x-box.l+x,y:e.y-box.t+y};if(bodyResize){v.w=width;v.h=height}shifts.set(old,v);ordered.push(old)}
   y+=height+q.gap;
 }}
 // Repack source records only at their existing affected slots. This preserves
 // document traversal order and remaps every native indexed field one-to-one.
 let dest=clone(d),indices=[...shifts.keys()].sort((x,y)=>x-y),lookup=new Map();
 for(let [j,i] of ordered.entries()){lookup.set(i,indices[j]);dest.items[indices[j]]=shifts.get(i)}
 if([...lookup.values()].length!==indices.length||new Set(lookup.values()).size!==indices.length)fail('블록 순서 보존 실패');
 dest.tail='\n'+d.meta.rows.map(row=>{let line=indexed(row)&&lookup.has(row.id)?remapIndexedRecord(row.line,lookup.get(row.id)):row.line;return line.endsWith('\n')?line:line+'\n'}).join('');dest.meta=tailInfo(dest.tail);dest=openGyo(serializeGyo(dest));
 if(dest.items.length!==d.items.length)fail('블록 내용 보존 실패');return {doc:dest,index:lookup.get(index)??lookup.get(u.i),page:drop.pg,changed:true}
}
function rigidBlock(d,i){let e=d.items[i],k=itemBlock(d,i),ids=e?peers(d,i):[];if(!e||!k||!ids.length||ids.some(j=>d.items[j].page!==e.page||disallow(d,j)||itemBlock(d,j)!==k)||sid(e)||body(e))return null;return {ids,k}}
export function canRigidSelection(d,ids,pg){
 if(!scopedGuard(d)||!ids.length)return false;let set=new Set(ids);return ids.every(i=>{let e=d.items[i];if(!e||e.page!==pg)return false;if(objectOps.canEdit(d,i).enabled)return true;let q=rigidBlock(d,i);return !!q&&q.ids.every(j=>set.has(j))})
}
export function moveRigidSelection(d,ids,from,to,x,y){
 if(!canRigidSelection(d,ids,from))fail('연결된 블록을 해체하지 않고 이동할 수 없습니다. 쓰기 모드의 손잡이를 사용하세요.');
 let b=objectOps.bounds(d,ids),dim=dimensions(d,to);if(to<0||to>=d.pages||b.w>dim.w+.001||b.h>dim.h+.001)fail('대상 쪽에 블록 전체를 배치할 수 없습니다.');if(to!==from&&(x<0||y<0||x+b.w>dim.w+.001||y+b.h>dim.h+.001))fail('블록 전체가 대상 쪽 안에 들어가도록 놓으세요.');
 let o=clone(d),dx=Math.max(0,Math.min(dim.w-b.w,x))-b.l,dy=Math.max(0,Math.min(dim.h-b.h,y))-b.t;if(dx===0&&dy===0&&from===to)return {doc:d,selection:ids};
 for(let i of ids){let e=o.items[i];e.page=to;e.x+=dx;e.y+=dy;objectOps.checkGeometry(o,e);let k=itemBlock(d,i);if(k>0){const remove=new Set(['GYO_BLOCK','GYO_FILL_COLUMN','GYO_SIZED','GYO_GAP']);for(let row of d.meta.rows)if(row.id===i&&remove.has(row.k))o.tail=o.tail.replace(row.line,'');o.tail+='\nGYO_BLOCK '+i+' '+(-k)+' 0 0 -1\nGYO_SIZED '+i+'\n'}}
 o.meta=tailInfo(o.tail);return {doc:openGyo(serializeGyo(o)),selection:ids}
}

// Resize from the actual handle, keeping its opposite edge fixed. Images and
// groups containing text retain their aspect ratio. Unsupported/linked objects
// keep the existing specialized resizing controls.
export function resizeBox(d,ids,pg,dir,dx,dy,shift=false){
 const b=objectOps.bounds(d,ids),p=dimensions(d,pg);if(!ids.length||!(b.w>0&&b.h>0))return null;
 const ew=dir.includes('e'),ww=dir.includes('w'),ss=dir.includes('s'),nn=dir.includes('n'),xsign=ew?1:ww?-1:0,ysign=ss?1:nn?-1:0,uniform=shift||ids.some(i=>d.items[i].kind===5)||ids.length>1&&ids.some(i=>d.items[i].kind===0),min=Math.min(5,b.w,b.h);
 let x=b.l,y=b.t,w=b.w,h=b.h;
 if(uniform){let wx=xsign?xsign*dx:0,hy=ysign?ysign*dy:0,scale=xsign&&ysign?1+(b.w*wx+b.h*hy)/(b.w*b.w+b.h*b.h):xsign?1+wx/b.w:1+hy/b.h;
  let maxX=xsign===1?(p.w-b.l)/b.w:xsign===-1?b.r/b.w:2*Math.min(b.l+b.w/2,p.w-b.l-b.w/2)/b.w,maxY=ysign===1?(p.h-b.t)/b.h:ysign===-1?b.b/b.h:2*Math.min(b.t+b.h/2,p.h-b.t-b.h/2)/b.h;scale=Math.max(Math.min(1,Math.max(min/b.w,min/b.h)),Math.min(maxX,maxY,scale));w=b.w*scale;h=b.h*scale;x=xsign===1?b.l:xsign===-1?b.r-w:b.l+(b.w-w)/2;y=ysign===1?b.t:ysign===-1?b.b-h:b.t+(b.h-h)/2
 }else{if(xsign===1)w=Math.max(min,Math.min(p.w-b.l,b.w+dx));else if(xsign===-1){x=Math.max(0,Math.min(b.r-min,b.l+dx));w=b.r-x}if(ysign===1)h=Math.max(min,Math.min(p.h-b.t,b.h+dy));else if(ysign===-1){y=Math.max(0,Math.min(b.b-min,b.t+dy));h=b.b-y}}
 return {x,y,w,h,uniform}
}
export function resizeAnchoredSelection(d,ids,pg,r,measureText){
 if(!r||!ids.every(i=>objectOps.canEdit(d,i).enabled)||classifyExport(d).restricted)fail('이 개체는 전용 마법사에서 크기를 조정하세요.');
 let b=objectOps.bounds(d,ids);if(Math.abs(b.l-r.x)+Math.abs(b.t-r.y)+Math.abs(b.w-r.w)+Math.abs(b.h-r.h)<.001)return {doc:d,selection:ids};
 if(ids.length===1&&d.items[ids[0]].kind===0)return objectOps.editPart(d,ids[0],{x:r.x,y:r.y,w:r.w,h:r.h},{measureText});
 const staged=clone(d);for(let i of ids){staged.items[i].x+=r.x-b.l;staged.items[i].y+=r.y-b.t}
 return objectOps.resizeSelection(staged,ids,pg,r.w,r.h,{uniform:r.uniform,measureText})
}

import {nativeFlowFootprints} from './structured-gap.mjs';
import {noteStoryInfo} from './note-story-editor.mjs';
import {storyLinks,validateStoryLinks,remapStoryLinkRows} from './story-links.mjs';
import {indexNotes} from './notes.mjs';
import {readReferences,linkManifest} from './reference-core.mjs';
import {frames,readDocumentMeta} from './document-meta.mjs';
import {tailInfo,pageVisible} from './gyo.mjs';
export function persistedBodyGap(doc,i){let raw=doc.meta.objectMap.get(i)?.get('GYO_GAP');if(!raw||doc.items[i]?.kind!==0)return null;let m=/^\s*GYO_GAP\s+\d+\s+([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*$/.exec(raw),v=m?Number(m[1]):NaN;if(!Number.isFinite(v)||v<0||v>30||doc.items[i]?.idx!==-3||doc.items[i].kind!==0||doc.items[i].type)throw Error('잘못된 본문 간격 데이터입니다.');return v}
export function pageFrames(meta,pg){let p=meta.sheets[pg]||meta.layout;return frames(p)}
export function pageSlots(doc,meta,pg,exclude=()=>false){
 let l=meta.sheets[pg]||meta.layout, gap=l.gap;
 const fixed=nativeFlowFootprints(doc,doc.items.map((e,i)=>({e,i})).filter(({e,i})=>e.page===pg&&!exclude(e,i)&&pageVisible(doc,i)),l);
 return pageFrames(meta,pg).flatMap((f,frame)=>{
  let clips=fixed.filter(({e})=>e.x<f.x+f.w+.001&&e.x+e.w>f.x-.001).map(({e,i,afterGap})=>[Math.max(f.y,e.y-gap),Math.min(f.b,e.y+Math.max(e.h,0.2)+afterGap)]).filter(([a,b])=>a<b).sort((a,b)=>a[0]-b[0]);let slots=[],y=f.y;
  for(let [a,b]of clips){if(a>y+.01)slots.push({page:pg,frame,x:f.x,y,w:f.w,b:a});y=Math.max(y,b)}if(f.b>y+.01)slots.push({page:pg,frame,x:f.x,y,w:f.w,b:f.b});return slots
 });
}
export function bestClickSlot(doc,pg,point,h=7){let meta=readDocumentMeta(doc),slots=pageSlots(doc,meta,pg).filter(s=>s.b-s.y>=h);let best=null,score=Infinity;for(let s of slots){let y=Math.max(s.y,Math.min(point.y,s.b-h)),dx=Math.max(s.x-point.x,0,point.x-s.x-s.w),v=dx*dx+(y-point.y)**2;if(v<score-.0001||Math.abs(v-score)<=.0001&&y>(best?.y??-Infinity)){score=v;best={page:pg,x:s.x,y,w:s.w,h}}}return best}
export function bestSlot(doc,pg,point,h=7){let meta=readDocumentMeta(doc),slots=pageSlots(doc,meta,pg).filter(s=>s.b-s.y>=h);if(!slots.length)return null;
 let score=s=>Math.hypot(Math.max(s.x-point.x,0,point.x-s.x-s.w),Math.max(s.y-point.y,0,point.y-s.b));let s=slots.reduce((a,b)=>score(a)<=score(b)?a:b);return{page:pg,x:s.x,y:s.y,w:s.w,h}
}
const storyInheritedKeys=new Set(['GYO_ROLE','GYO_FONT','GYO_KWORD']);
function inheritedStoryRows(doc,items){let sig=null,slots=[];for(let {i} of items){let rows=[...(doc.meta.objectMap.get(i)?.entries()??[])].filter(([k])=>storyInheritedKeys.has(k)).map(([k,line])=>({k,suffix:line.trim().replace(/^\S+\s+\d+/,'' )})).sort((a,b)=>a.k.localeCompare(b.k));let now=JSON.stringify(rows);if(sig===null){sig=now;slots=rows}else if(sig!==now)throw Error('본문 조각의 글꼴·스타일이 서로 다릅니다.');}return slots}
export function canMixedFlow(doc,id,storyId){return inspectMixedFlow(doc,id,storyId,false)}
// Used for an in-frame reference edit only. Never grants permission to reflow around protected anchors.
export function canReferenceInAnchoredFrame(doc,id,storyId){return inspectMixedFlow(doc,id,storyId,true)}
function inspectMixedFlow(doc,id,storyId,fixedReference){
 if(doc.meta.keyMap.has('GYO_EXAM'))return false;
 let a=doc.items.map((e,i)=>({e,i})).filter(({e})=>storyId(e)===id);
 if(!a.length||a.some(({e,i})=>e.group!==0||[...(doc.meta.objectMap.get(i)?.keys()??[])].some(k=>k!=='GYO_BOOKREF'&&k!=='GYO_GAP'&&!storyInheritedKeys.has(k))))return false;try{let gaps=a.filter(({i})=>persistedBodyGap(doc,i)!==null);if(gaps.length>1||gaps.length===1&&gaps[0].i!==a.at(-1).i)return false}catch{return false}
 try{
  inheritedStoryRows(doc,a);let m=readDocumentMeta(doc),first=Math.min(...a.map(({e})=>e.page)),ids=new Set(a.map(({i})=>i));
  // Bounded extension: only a new independent story physically after every note/caption/link/TOC anchor.
  // Earlier anchored page geometry cannot be moved or encroached on; long-note continuation pages are export-only.
  if(doc.meta.keyMap.has('GYO_NOTE')){
   if(doc.meta.keyMap.has('GYO_GRID')||doc.meta.keyMap.has('GYO_TEXT')||doc.meta.keyMap.has('GYO_TEXT2'))return false;
   let info=noteStoryInfo(doc,a),notes=indexNotes(doc,m).order;
   if(notes.some(n=>ids.has(n.index)?!info:n.page>=first))return false;
  }
  if(doc.meta.keyMap.has('GYO_BOOKREF')||doc.items.some(e=>e.data==='toc:live:1')){
   let r=readReferences(doc);linkManifest(doc);storyLinks(doc,a);
   if([...r.refs].some(([i,r])=>ids.has(i)?!!r.id:!fixedReference&&doc.items[i].page>=first)||(!fixedReference&&doc.items.some(e=>e.data==='toc:live:1'&&e.page>=first)))return false;
  }
  return true;
 }catch{return false}
}
const indexKeys=new Set(['GYO_GENOGRAM','GYO_FILL_COLUMN','GYO_QORD','GYO_QANSWER','GYO_KWORD','GYO_SIZED','GYO_ROLE','GYO_TYPO','GYO_FONT','GYO_COLUMN_END','GYO_CELL','GYO_BLOCK','GYO_GAP','GYO_TEXT','GYO_TEXT2','GYO_SPARK_CELL','GYO_BOOKREF']);
const globalKeys=new Set(['GYO_FOLIO','GYO_LAYOUT','GYO_LAYOUT_H','GYO_SHEET','GYO_SHEET_H','GYO_GRID','GYO_STYLE','GYO_SKIN','GYO_DESIGN','GYO_MASTER','GYO_FOOTER','GYO_NOTE']);
// Keep all non-story objects in original order; replace old story records in-place,
// append additional slots, remap known index metadata only when removal shifts indices.
export function replaceStory(doc,old,newItems,plannedMeta){let ids=new Set(old.map(x=>x.i)),mapping=new Map(),items=[],targetIndexes=[],j=0;
 for(let [i,e]of doc.items.entries()){if(ids.has(i)){if(j<newItems.length){targetIndexes[j]=items.length;items.push(newItems[j++]);}}else{mapping.set(i,items.length);items.push(e)}}
 while(j<newItems.length){targetIndexes[j]=items.length;items.push(newItems[j++])}
 let inherited=inheritedStoryRows(doc,old),links=validateStoryLinks(doc,old,newItems.map(e=>e.text).join('')),gap=persistedBodyGap(doc,old.at(-1).i);let shifted=[...mapping].some(([a,b])=>a!==b),tail=doc.tail;
 if(shifted||links.size||gap!==null||inherited.length){tail='\n';for(let {k,line,id}of doc.meta.rows){if((k==='GYO_BOOKREF'||k==='GYO_GAP'||storyInheritedKeys.has(k))&&ids.has(id))continue;if(indexKeys.has(k)){let pat=k==='GYO_SPARK_CELL'?/^(\s*GYO_SPARK_CELL\s+\d+\s+)(\d+)(?=\s)/:/^(\s*\S+\s+)(\d+)(?=\s|$)/,m=pat.exec(line);if(!m||!mapping.has(+m[2]))throw Error('Cannot safely remap index metadata '+k);tail+=line.replace(pat,(_,a,b)=>a+mapping.get(+b));}else if(globalKeys.has(k))tail+=line;else throw Error('Cannot safely remap unknown metadata '+k);if(!tail.endsWith('\n'))tail+='\n'}}
 // Inherit actual preceding page layout including local grid; never duplicate local running bands.
 let pages=Math.max(doc.pages,...newItems.map(e=>e.page+1));for(let pg=doc.pages;pg<pages;pg++){let src=plannedMeta.sheets[pg];if(src){let v=[src.left,src.right,src.top,src.bottom,src.gap,src.gutter,src.columns].join(' ');tail+='\nGYO_SHEET'+(src.landscape?'_H':'')+' '+pg+' '+v+'\n';if(src.regions.length)tail+='GYO_GRID '+pg+' '+src.regions.length+' '+src.regions.map(q=>[q.end,q.gutter,q.weights.length,...q.weights].join(' ')).join(' ')+'\n'}}
 for(let i of targetIndexes)for(let r of inherited)tail+='\n'+r.k+' '+i+r.suffix+'\n';tail+=remapStoryLinkRows(newItems,targetIndexes,links);if(gap!==null){let idx=targetIndexes.at(-1);items[idx].idx=-3;tail+='\nGYO_GAP '+idx+' '+gap+'\n'}doc.items=items;doc.pages=pages;doc.tail=tail;doc.meta=tailInfo(tail);return targetIndexes
}

export function storyCollision(doc,id,storyId){let a=doc.items.filter(e=>storyId(e)===id),b=doc.items.filter((e,i)=>storyId(e)!==id&&pageVisible(doc,i));return a.some(e=>b.some(k=>k.page===e.page&&e.x<k.x+k.w&&e.x+e.w>k.x&&e.y<k.y+Math.max(k.h,.2)&&e.y+e.h>k.y))}

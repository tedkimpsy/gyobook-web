import {frames,readDocumentMeta} from './document-meta.mjs';
import {tailInfo,pageVisible} from './gyo.mjs';
export function pageFrames(meta,pg){let p=meta.sheets[pg]||meta.layout;return frames(p)}
export function pageSlots(doc,meta,pg,exclude=()=>false){
 let l=meta.sheets[pg]||meta.layout, gap=l.gap;
 const fixed=doc.items.map((e,i)=>({e,i})).filter(({e,i})=>e.page===pg&&!exclude(e,i)&&pageVisible(doc,i));
 return pageFrames(meta,pg).flatMap((f,frame)=>{
  let clips=fixed.filter(({e})=>e.x<f.x+f.w+.001&&e.x+e.w>f.x-.001).map(({e})=>[Math.max(f.y,e.y-gap),Math.min(f.b,e.y+Math.max(e.h,0.2)+gap)]).filter(([a,b])=>a<b).sort((a,b)=>a[0]-b[0]);let slots=[],y=f.y;
  for(let [a,b]of clips){if(a>y+.01)slots.push({page:pg,frame,x:f.x,y,w:f.w,b:a});y=Math.max(y,b)}if(f.b>y+.01)slots.push({page:pg,frame,x:f.x,y,w:f.w,b:f.b});return slots
 });
}
export function bestSlot(doc,pg,point,h=7){let meta=readDocumentMeta(doc),slots=pageSlots(doc,meta,pg).filter(s=>s.b-s.y>=h);if(!slots.length)return null;
 let score=s=>Math.hypot(Math.max(s.x-point.x,0,point.x-s.x-s.w),Math.max(s.y-point.y,0,point.y-s.b));let s=slots.reduce((a,b)=>score(a)<=score(b)?a:b);return{page:pg,x:s.x,y:s.y,w:s.w,h}
}
export function canMixedFlow(doc,id,storyId){if(doc.meta.keyMap.has('GYO_EXAM')||doc.meta.keyMap.has('GYO_NOTE')||doc.meta.keyMap.has('GYO_BOOKREF'))return false;let a=doc.items.map((e,i)=>({e,i})).filter(({e})=>storyId(e)===id);if(!a.length||a.some(({e,i})=>e.group!==0||doc.meta.objectMap.has(i)))return false;try{readDocumentMeta(doc);return true}catch{return false}}
const indexKeys=new Set(['GYO_GENOGRAM','GYO_FILL_COLUMN','GYO_QORD','GYO_QANSWER','GYO_KWORD','GYO_SIZED','GYO_ROLE','GYO_TYPO','GYO_FONT','GYO_COLUMN_END','GYO_CELL','GYO_BLOCK','GYO_GAP','GYO_TEXT','GYO_TEXT2','GYO_SPARK_CELL','GYO_BOOKREF']);
const globalKeys=new Set(['GYO_FOLIO','GYO_LAYOUT','GYO_LAYOUT_H','GYO_SHEET','GYO_SHEET_H','GYO_GRID','GYO_STYLE','GYO_SKIN','GYO_DESIGN','GYO_MASTER','GYO_FOOTER']);
// Keep all non-story objects in original order; replace old story records in-place,
// append additional slots, remap known index metadata only when removal shifts indices.
export function replaceStory(doc,old,newItems,plannedMeta){let ids=new Set(old.map(x=>x.i)),mapping=new Map(),items=[],targetIndexes=[],j=0;
 for(let [i,e]of doc.items.entries()){if(ids.has(i)){if(j<newItems.length){targetIndexes[j]=items.length;items.push(newItems[j++]);}}else{mapping.set(i,items.length);items.push(e)}}
 while(j<newItems.length){targetIndexes[j]=items.length;items.push(newItems[j++])}
 let shifted=[...mapping].some(([a,b])=>a!==b),tail=doc.tail;
 if(shifted){tail='\n';for(let {k,line}of doc.meta.rows){if(indexKeys.has(k)){let pat=k==='GYO_SPARK_CELL'?/^(\s*GYO_SPARK_CELL\s+\d+\s+)(\d+)(?=\s)/:/^(\s*\S+\s+)(\d+)(?=\s|$)/,m=pat.exec(line);if(!m||!mapping.has(+m[2]))throw Error('Cannot safely remap index metadata '+k);tail+=line.replace(pat,(_,a,b)=>a+mapping.get(+b));}else if(globalKeys.has(k))tail+=line;else throw Error('Cannot safely remap unknown metadata '+k);if(!tail.endsWith('\n'))tail+='\n'}}
 // Inherit actual preceding page layout including local grid; never duplicate local running bands.
 let pages=Math.max(doc.pages,...newItems.map(e=>e.page+1));for(let pg=doc.pages;pg<pages;pg++){let src=plannedMeta.sheets[pg];if(src){let v=[src.left,src.right,src.top,src.bottom,src.gap,src.gutter,src.columns].join(' ');tail+='\nGYO_SHEET'+(src.landscape?'_H':'')+' '+pg+' '+v+'\n';if(src.regions.length)tail+='GYO_GRID '+pg+' '+src.regions.length+' '+src.regions.map(q=>[q.end,q.gutter,q.weights.length,...q.weights].join(' ')).join(' ')+'\n'}}
 doc.items=items;doc.pages=pages;doc.tail=tail;doc.meta=tailInfo(tail);return targetIndexes
}

export function storyCollision(doc,id,storyId){let a=doc.items.filter(e=>storyId(e)===id),b=doc.items.filter((e,i)=>storyId(e)!==id&&pageVisible(doc,i));return a.some(e=>b.some(k=>k.page===e.page&&e.x<k.x+k.w&&e.x+e.w>k.x&&e.y<k.y+Math.max(k.h,.2)&&e.y+e.h>k.y))}

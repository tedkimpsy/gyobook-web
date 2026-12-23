import {bestSlot} from './mixed-flow.mjs';
import {remapIndexedRecord,indexedRecordPattern,openGyo,serializeGyo,tailInfo,dimensions,layout,pageVisible} from './gyo.mjs';
const indexKeys=new Set(['GYO_GENOGRAM','GYO_FILL_COLUMN','GYO_KWORD','GYO_SIZED','GYO_ROLE','GYO_TYPO','GYO_FONT','GYO_COLUMN_END','GYO_CELL','GYO_BLOCK','GYO_GAP','GYO_TEXT','GYO_TEXT2','GYO_SPARK_CELL']);
const globals=new Set(['GYO_FOLIO','GYO_LAYOUT','GYO_LAYOUT_H','GYO_SHEET','GYO_SHEET_H','GYO_GRID','GYO_STYLE','GYO_SKIN','GYO_DESIGN','GYO_MASTER','GYO_FOOTER']);
export function removeSelected(doc,index){
 let e=doc.items[index];if(!e)throw Error('선택한 블록이 없습니다.');
 let selected=new Set(doc.items.map((x,i)=>i===index||e.group&&x.group===e.group&&x.page===e.page?i:-1).filter(i=>i>=0));
 if(e.group&&doc.items.some(x=>x.group===e.group&&x.page!==e.page))throw Error('여러 쪽에 걸친 블록은 개별 삭제할 수 없습니다.');
 if(e.data?.startsWith('webflow:v1:')&&doc.items.filter(x=>x.data===e.data).length>1)throw Error('여러 쪽에 걸친 본문은 쓰기 모드에서 삭제하세요.');
 if(doc.items.some((x,i)=>selected.has(i)&&/^flow:(?:continued|list)/.test(x.data)))throw Error('연속 본문은 쓰기 모드에서 삭제하세요.');
 let mapping=new Map(),items=[];for(let[i,x]of doc.items.entries())if(!selected.has(i)){mapping.set(i,items.length);items.push(x)}
 let tail='\n';for(let row of doc.meta.rows){if(indexKeys.has(row.k)){let m=indexedRecordPattern(row.k).exec(row.line);if(!m||!mapping.has(+m[2])&&!selected.has(+m[2]))throw Error('잘못된 개체 서식 정보');if(mapping.has(+m[2]))tail+=remapIndexedRecord(row.line,mapping.get(+m[2]));}
 else if(globals.has(row.k))tail+=row.line;else throw Error('연결된 서식/각주/시험지 정보를 보호하기 위해 삭제하지 않았습니다.');
 if(!tail.endsWith('\n'))tail+='\n'}
 return openGyo(serializeGyo({...doc,items,tail,meta:tailInfo(tail),originalCount:-1}));
}
export function nearbyBody(doc,page,point,eligible){
 let best=null,score=Infinity;for(let [i,e]of doc.items.entries()){if(e.page!==page||!eligible(e,i))continue;let dx=Math.max(e.x-point.x,0,point.x-e.x-e.w),dy=Math.max(e.y-point.y,0,point.y-e.y-e.h),d=Math.hypot(dx,dy);if(d<score){score=d;best={i,distance:d}}}return best
}
export function safeBodySlot(doc,page,point,h=7){return bestSlot(doc,page,point,h)}

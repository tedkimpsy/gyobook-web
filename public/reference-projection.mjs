import {openGyo,serializeGyo,makeItem} from './gyo.mjs';
import {tocProjection,linkManifest} from './reference-core.mjs';
export const isTocMarker=e=>e.kind===0&&e.data==='toc:live:1';
export const hasReferences=d=>d.meta.keyMap.has('GYO_BOOKREF')||d.items.some(isTocMarker);
export function projectReferences(source){
 const doc=openGyo(serializeGyo(source)),manifest=linkManifest(doc),plan=tocProjection(doc);
 if(plan.missing)throw Error('목차 공간이 부족합니다. 목차를 갱신하세요.');
 const items=doc.items.slice();
 for(const sheet of plan.sheets){
  const index=items.findIndex(e=>e.page===sheet.page&&isTocMarker(e));
  if(index<0)throw Error('목차 원본이 없습니다.');
  const projected=sheet.items.map(e=>makeItem(e));items[index]=projected[0];items.push(...projected.slice(1));
 }
 // Only disposable output projection strips references; authored data remains untouched.
 const tail=doc.tail.replace(/^\s*GYO_BOOKREF[^\n]*\n/gm,'\n');
 return {doc:openGyo(serializeGyo({...doc,items,tail})),manifest};
}

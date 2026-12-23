import {itemBlock,openGyo,serializeGyo} from './gyo.mjs';
// Verified R54.5 V-series independent enclosing frames; canonical source kept unchanged.
const FRAME={
 665:[8,16382457],666:[8,16448250],667:[6,16382458],668:[6,16382458],669:[8,16382457],670:[8,16382457],671:[6,16382458],672:[6,16382458],673:[6,16382458],674:[6,16382458],675:[6,16382458],676:[6,16382458],677:[6,16382458],678:[6,16382458],679:[6,16382458],681:[6,16645629],682:[8,16777215],684:[6,16645629],685:[6,16645629],686:[6,16645629],687:[6,16645629],688:[6,16645629],690:[6,16382458]
};
export function diagramBackgroundInfo(doc,index){
 const item=doc.items[index];if(!item?.group||doc.meta.keyMap.has('GYO_EXAM'))return null;
 const id=Math.abs(itemBlock(doc,index)),rule=FRAME[id];if(!rule)return null;
 const indices=doc.items.map((e,i)=>e.page===item.page&&e.group===item.group?i:-1).filter(i=>i>=0);
 if(indices.length<3||indices.some(i=>Math.abs(itemBlock(doc,i))!==id))return null;
 const frameIndex=indices[0],f=doc.items[frameIndex];
 if(f.kind!==rule[0]||f.data!=='textbook:block:1'||f.idx!==0||f.w<=0||f.h<=0||f.bg<-1||f.bg>0xffffff)return null;
 if(f.kind===8&&!/^M\s[\s\S]*\sZ\s*$/.test(f.text))return null;
 const children=indices.slice(1).map(i=>doc.items[i]);
 if(children.some(e=>e.x<f.x-.06||e.y<f.y-.06||e.x+e.w>f.x+f.w+.06||e.y+e.h>f.y+f.h+.06))return null;
 return{id,page:item.page,group:item.group,indices,frameIndex,fill:f.bg,defaultFill:rule[1]};
}
export function draftDiagramBackground(doc,index,fill){
 let info=diagramBackgroundInfo(doc,index);if(!info)throw Error('독립 배경이 있는 도해를 선택하세요.');
 if(!Number.isInteger(fill)||fill<-1||fill>0xffffff)throw Error('배경 색상 범위');
 if(fill===info.fill)return {doc,info,changed:false};
 let items=[...doc.items];items[info.frameIndex]={...items[info.frameIndex],bg:fill};
 return {doc:{...doc,items},info,changed:true};
}
export function commitDiagramBackground(doc,index,fill){
 let r=draftDiagramBackground(doc,index,fill);if(!r.changed)return r;
 let next=openGyo(serializeGyo(r.doc));let check=diagramBackgroundInfo(next,index);
 if(!check||check.fill!==fill)throw Error('도해 배경을 저장할 수 없습니다.');
 return {...r,doc:next,info:check};
}

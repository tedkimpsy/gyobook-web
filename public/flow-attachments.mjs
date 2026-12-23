import {openGyo,serializeGyo,itemBlock,dimensions,layout} from './gyo.mjs';
import {readReferences,renumberReferences} from './reference-core.mjs';
import {storyId} from './flow-body.mjs';
const overlaps=(a,b)=>a.page===b.page&&a.x<b.x+b.w-1e-6&&b.x<a.x+a.w-1e-6&&a.y<b.y+b.h-1e-6&&b.y<a.y+a.h-1e-6;
const protectedDoc=d=>['GYO_EXAM','GYO_TEACHER_PAGE','GYO_NOTE'].some(k=>d.meta.keyMap.has(k));
export function canBindImage(d,i){let e=d.items[i];return !!(e&&e.kind===5&&!e.group&&!e.type&&!protectedDoc(d)&&[0,-31].includes(itemBlock(d,i))&&/^[1-9]\d*$/.test(e.data)&&d.images[+e.data-1]&&[...(d.meta.objectMap.get(i)?.keys()||[])].every(k=>['GYO_BLOCK','GYO_SIZED'].includes(k)))}
export function captionPair(d,i){const a=d.items[i];if(!a?.group||protectedDoc(d))return null;
 const group=d.items.map((e,j)=>e.group===a.group?j:-1).filter(j=>j>=0);if(group.length!==2)return null;
 const image=group.find(j=>d.items[j].kind===5),caption=group.find(j=>d.items[j].kind===0&&!d.items[j].type);if(image===undefined||caption===undefined)return null;
 const c=d.items[caption],e=d.items[image];if(e.page!==c.page||!d.images[+e.data-1]||![0,-31].includes(itemBlock(d,image))||c.data||c.type||d.meta.objectMap.get(caption)?.size!==1||![...(d.meta.objectMap.get(image)?.keys()||[])].every(k=>['GYO_BLOCK','GYO_SIZED'].includes(k)))return null;
 try{let r=readReferences(d).refs.get(caption);if(!(r?.id>0)||r.links.size)return null}catch{return null}
 return {image,caption}
}
export function moveCaptionPair(source,i,values,measure){const p=captionPair(source,i);if(!p)throw Error('그림과 연결된 캡션을 찾을 수 없습니다.');
 const d=openGyo(serializeGyo(source)),a=d.items[p.image],c=d.items[p.caption],oldW=a.w,oldH=a.h;
 const pg=values.page??a.page,x=values.x??a.x,y=values.y??a.y,w=values.w??a.w,h=oldH*w/oldW;
 if(!Number.isInteger(pg)||pg<0||pg>=d.pages||![x,y,w,h].every(Number.isFinite)||w<1||h<1)throw Error('문서 안의 쪽과 유효한 그림 크기를 지정하세요.');
 if(d.meta.keyMap.has('GYO_MASTER')||d.meta.keyMap.has('GYO_FOOTER'))throw Error('머리말·꼬리말이 있는 문서에서는 캡션 묶음을 별도로 배치하세요.');
 Object.assign(a,{page:pg,x,y,w,h});Object.assign(c,{page:pg,x,y:y+h+2.5,w});if(w!==oldW)c.h=measure(c,w);
 const dim=dimensions(d,pg),l=layout(d,pg);
 for(const q of [a,c]){if(!(q.h>0)||q.x<0||q.y<0||q.x+q.w>dim.w+.001||q.y+q.h>dim.h-l.bottom+.001||d.items.some((other,j)=>j!==p.image&&j!==p.caption&&overlaps(q,other)))throw Error('그림과 캡션을 함께 놓을 공간이 부족합니다.');}
 return renumberReferences(d)
}
const geom=e=>[e.kind,e.type,e.group,e.idx,e.data,e.text,e.page,e.x,e.y,e.w,e.h,e.pt,e.stroke,e.fg,e.bg];
const onlyFrameKeys=new Set(['GYO_FOLIO','GYO_LAYOUT','GYO_LAYOUT_H','GYO_SHEET','GYO_SHEET_H','GYO_BLOCK','GYO_SIZED']);
export function fixedStoryForLayout(d){try{
 if(!d.items.length||[...d.meta.keyMap.keys()].some(k=>!onlyFrameKeys.has(k)))return null;
 const ids=new Set(d.items.map(storyId).filter(Boolean));if(ids.size!==1)return null;
 const id=[...ids][0],rows=d.items.map((e,i)=>({e,i})).filter(z=>!storyId(z.e));if(!rows.length||rows.some(({e,i})=>e.type||e.group||!(e.kind===5?canBindImage(d,i):e.kind===1&&!e.data&&!e.text&&!d.meta.objectMap.get(i)?.size)))return null;
 if(d.items.some((e,i)=>storyId(e)&&(e.type||e.group||e.idx!==-3||d.meta.objectMap.get(i)?.size)))return null;
 return {id,fixed:JSON.stringify(rows.map(z=>geom(z.e)))}
 }catch{return null}}
export function checkFixedStory(d,plan,after){const fixed=d.items.filter(e=>!storyId(e));
 if(JSON.stringify(fixed.map(geom))!==plan.fixed)throw Error('고정 개체가 변경되어 쪽 설정을 적용하지 않았습니다.');
 for(const e of fixed){const b=dimensions(d,e.page);if(e.x<0||e.y<0||e.x+e.w>b.w+.001||e.y+e.h>b.h+.001)throw Error('새 용지 밖으로 나가는 고정 개체가 있습니다. 위치를 먼저 조정하세요.');}
 if(after&&d.items.some(e=>storyId(e)===plan.id&&fixed.some(z=>overlaps(e,z))))throw Error('본문과 고정 개체가 겹쳐 쪽 설정을 적용하지 않았습니다.');
}

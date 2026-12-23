import {openGyo,serializeGyo,layout,tailInfo} from './gyo.mjs';
import {readDocumentMeta,frames,serializeDocumentMeta} from './document-meta.mjs';
import {readStarter,editStarter,placeHeadingPair} from './document-design.mjs';
export function documentDesignOperation({wrap,mode,bytes,page,patch,type,title,body}){
 const d=openGyo(bytes); if(d.pages>2000||d.meta.keyMap.has('GYO_EXAM')||d.meta.keyMap.has('GYO_TEACHER_PAGE')||d.meta.keyMap.has('GYO_QANSWER'))throw Error('시험지 또는 보호 문서에 적용할 수 없습니다.');
 if(!Number.isInteger(page)||page<0||page>=d.pages)throw Error('쪽 번호 오류');
 if(mode==='starter'){let u=readStarter(d,page);if(!patch||Object.keys(patch).some(k=>!Object.hasOwn(u.fields,k)))throw Error('시작면 필드 오류');return {bytes:serializeGyo(editStarter(d,page,patch,{wrap})),page,selection:u.start}}
 if(mode!=='heading'||![796,797,798,799].includes(type)||typeof title!=='string'||!title.trim()||title.length>300||!Array.isArray(body)||!body.length||body.length>60||body.some(x=>typeof x!=='string'||x.length>5000))throw Error('제목과 본문 입력 오류');
 if(d.meta.keyMap.has('GYO_NOTE')||d.meta.keyMap.has('GYO_BOOKREF')||d.meta.keyMap.has('GYO_SPARK_CELL')||d.meta.keyMap.has('GYO_GRID')||d.meta.keyMap.has('GYO_TEXT')||d.meta.keyMap.has('GYO_TEXT2')||d.meta.keyMap.has('GYO_DESIGN'))throw Error('복합 조판 문서의 안전한 제목 삽입은 별도 지원이 필요합니다.');
 const m=readDocumentMeta(d),lay=m.sheets[page]??m.layout,slots=[];
 for(const f of frames(lay)){let y=Math.max(f.y,...d.items.filter(e=>e.page===page&&e.x<f.x+f.w-.01&&e.x+e.w>f.x+.01&&e.y<f.b&&e.y+e.h>f.y).map(e=>e.y+e.h+lay.gap));if(y<f.b)slots.push({...f,page,y})}
 // New pages are appended only at the document end; refuse moving pre-existing pages silently.
 for(let pg=d.pages;pg<Math.min(2000,d.pages+8);pg++)for(const f of frames(lay))slots.push({...f,page:pg});
 const group=Math.max(0,...d.items.map(e=>e.group))+1,r=placeHeadingPair(type,slots,{wrap,title,body,group}),off=d.items.length;
 for(let e of r.parts)d.items.push(e);for(let l of r.metadata)m.other.push(l.replace(/^(\S+)\s+(\d+)/,(_,k,n)=>k+' '+(Number(n)+off))+'\n');
 for(let pg=d.pages;pg<=r.lastPage;pg++)m.sheets[pg]={...lay};d.pages=Math.max(d.pages,r.lastPage+1);m.pages=d.pages;d.tail=serializeDocumentMeta(d,m);return {bytes:serializeGyo(openGyo(serializeGyo(d))),page:r.firstPage,selection:off};
}

import {insertTemplatePage,layout,dimensions,openGyo,serializeGyo} from './gyo.mjs';
import {readDocumentMeta} from './document-meta.mjs';
import {indexNotes} from './notes.mjs';
import {linkManifest} from './reference-core.mjs';
import {designState} from './document-design.mjs';
import {runningElements,bandsState} from './running-bands.mjs';
import {classifyExport} from './export-policy.mjs';
const advancedPageKeys=new Set(['GYO_NOTE','GYO_BOOKREF','GYO_DESIGN','GYO_MASTER','GYO_FOOTER']);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// Gallery full-page append only: preserve every pre-existing item ordinal and raw metadata.
// Do not use the generic page-pack remapper, which can renumber groups, images and notes.
export function insertGalleryPage(dest,source){
 if(!dest.meta.rows.some(r=>advancedPageKeys.has(r.k)))return insertTemplatePage(dest,source);
 const d=openGyo(serializeGyo(dest)),s=openGyo(serializeGyo(source)),m=readDocumentMeta(d);
 if(!d.items.length||classifyExport(d).restricted||classifyExport(s).restricted)throw Error('시험지·정답 또는 특수 서식에는 이 페이지 추가를 사용할 수 없습니다.');
 if(s.pages!==1)throw Error('고급 문서에는 검증된 한 쪽 서식만 추가할 수 있습니다.');
 if(Object.values(m.notes).some(n=>n.end))throw Error('미주 위치를 보존하려면 미주가 포함된 문서에는 이 페이지 추가를 사용할 수 없습니다.');
 if(s.items.some(e=>!e.kind&&/[\uE001-\uF8FF]/.test(e.text)))throw Error('서식의 주석 문자와 기존 각주가 충돌할 수 있습니다.');
 const notes=indexNotes(d,m).order;
 if(notes.length!==Object.keys(m.notes).length)throw Error('기존 각주 연결을 확인하세요.');
 const links=linkManifest(d),design=designState(d),bands=bandsState(d);
 const result=insertTemplatePage(d,s,null,{forceNew:true,advancedAppend:true}),next=result.doc,nm=readDocumentMeta(next);
 if(!same(notes,indexNotes(next,nm).order)||!same(m.notes,nm.notes)||!same(design,designState(next))||!same(bands,bandsState(next)))throw Error('기존 문서의 각주 또는 디자인을 보존할 수 없습니다.');
 const after=linkManifest(next);
 if(!same(links.references,after.references)||!same(links.toc,after.toc)||!same(links.external,after.external.filter(x=>x.page<d.pages)))throw Error('기존 목차 또는 참조 연결을 보존할 수 없습니다.');
 for(let pg=d.pages;pg<next.pages;pg++){
  const projected=runningElements(next,pg,bands);
  // Horizontal/vertical authored rules have zero height/width and are intentionally
  // excluded from ordinary rectangle overlap checks in runningElements.
  // An explicit inherited band may still run across the rule: do not insert then.
  if([...bands.masters,...bands.footers].some(b=>b.local===0&&b.text)){
   const lines=next.items.filter(e=>e.page===pg&&[3,4].includes(e.kind));
   for(let t of projected.filter(e=>!e.kind&&e.text)){
    if(lines.some(e=>{const pad=Math.max(.12,e.stroke*25.4/72/2);return e.x+e.w+pad>t.x&&e.x-pad<t.x+t.w&&e.y+e.h+pad>t.y&&e.y-pad<t.y+t.h}))throw Error((pg+1)+'쪽: 문서의 머리말·꼬리말과 서식의 선이 겹칩니다. 문서 설정에서 위치를 조정하세요.');
   }
  }
 }
 return result;
}
export function galleryPagePlacement(doc,source,page){try{const plan=insertGalleryPage(doc,source),added=plan.doc.pages-doc.pages;return {ok:true,...plan,added,notice:(added?'문서 끝에 새 쪽 '+(plan.page+1)+'번을 추가합니다.':'현재 '+(plan.page+1)+'쪽에 삽입합니다.')+' '+formatNote(doc,source.images.length>0)}}catch(err){return {ok:false,notice:err.message}}}

export const formatNote=(doc,hasImages)=>doc.family==='GYO1'&&hasImages?'그림을 포함하므로 이미지 지원 형식(GYO2)으로 저장됩니다. 기존 원고는 유지됩니다.':'';
export function templatePlacement(doc,source,page,where){try{const plan=insertTemplatePage(doc,source,where==='current'?page:null,{forceNew:where==='new'}),added=plan.doc.pages-doc.pages;return {ok:true,...plan,added,notice:(added?'문서 끝에 새 쪽 '+(plan.page+1)+'번을 추가합니다.':'현재 '+(plan.page+1)+'쪽에 삽입합니다.')+' '+formatNote(doc,source.images.length>0)}}catch(err){return {ok:false,notice:where==='current'?'현재 쪽에 들어갈 공간 또는 조판 조건을 확인하세요. 새 쪽 추가를 선택하거나 크기를 줄이세요. '+err.message.replace('페이지 삽입을 선택하세요.','') :err.message}}}
// Native GYOGEN accepts only 82/120/172mm. Physical image placement is independent
// of that compatible model field (R54.5 FamilyChart::commit/putPicture preserves existing geometry).
export function genogramSize(state,sizing={choice:'auto',existingWidth:0},maxW=172,maxH=247){
 const sw=Number(state?.scene?.width),sh=Number(state?.scene?.height);if(!(sw>0&&sh>0&&maxW>0&&maxH>0))throw Error('가계도 크기를 확인하세요.');const ratio=sh/sw;
 // Scene marks use a stable 13-16 unit font and ~60-72 unit person symbol. 0.22mm/unit maintains roughly 8–10pt labels with 13–16mm figures.
 let wanted=sizing.choice==='keep'&&sizing.existingWidth>0?sizing.existingWidth:[82,120,172].includes(Number(sizing.choice))?Number(sizing.choice):Math.max(42,Math.min(172,Math.round(sw*.22*10)/10));
 let w=Math.min(wanted,maxW),h=w*ratio;if(h>maxH){w=(maxH-.1)/ratio;h=w*ratio}let pw=Math.ceil(w*300/25.4),ph=Math.ceil(h*300/25.4);if(!pw||!ph)throw Error('가계도 크기를 확인하세요.');h=w*ph/pw;if(h>maxH){h=maxH;w=h*pw/ph}return{w,h,wanted,choice:sizing.choice,limited:w<wanted-.01};
}
export function genogramPlacement(doc,state,page,where,sizing={choice:'auto',existingWidth:0}){if(!state?.scene||!state.source)return{ok:false,notice:'가계도 구성을 확인하세요.'};const pg=where==='new'?doc.pages:page,l=layout(doc,pg),d=dimensions(doc,pg);let w,h;try{({w,h}=genogramSize(state,sizing,d.w-l.left-l.right,d.h-l.top-l.bottom))}catch(err){return{ok:false,notice:err.message}}let y=where==='new'?l.top:Math.max(l.top,...doc.items.filter(e=>e.page===pg&&e.w>0&&e.h>0).map(e=>e.y+e.h+l.gap));if(!Number.isFinite(w+h+y)||w<=0||h<=0)return{ok:false,notice:'가계도 크기를 확인하세요.'};if(y+h>d.h-l.bottom+.001)return{ok:false,notice:'현재 쪽에는 높이 '+h.toFixed(1)+' mm가 필요한 가계도를 넣을 공간이 없습니다. 새 쪽 추가를 선택하거나 너비를 줄이세요.'};return{ok:true,pg,w,h,x:l.left,y,added:where==='new'?1:0,notice:(where==='new'?'문서 끝에 새 쪽 '+(pg+1)+'번을 추가합니다.':'현재 '+(pg+1)+'쪽에 삽입합니다.')+' '+w.toFixed(1)+' × '+h.toFixed(1)+' mm. '+formatNote(doc,true)}}

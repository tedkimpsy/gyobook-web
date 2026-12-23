import {indexNotes,printableText} from './notes.mjs';
import {readDocumentMeta} from './document-meta.mjs';
const pua=/[\uE001-\uF8FF]/g;const markers=s=>Array.from(s.matchAll(pua),x=>x[0]);const key=c=>c.charCodeAt(0)-0xe000;
const fail=()=>{throw Error('주석 표기는 그대로 유지하세요. 각주·미주의 추가 및 삭제는 관리 메뉴에서 처리합니다.')};
export function noteStoryInfo(doc,old,{fixed=false}={}){
 if(!doc.meta.keyMap.has('GYO_NOTE'))return null;
 const m=readDocumentMeta(doc),index=indexNotes(doc,m),ids=new Set(old.map(x=>x.i)),text=old.map(x=>x.e.text).join(''),seq=markers(text);
 if(!seq.length)return null;
 if(doc.meta.keyMap.has('GYO_BOOKREF')||doc.meta.keyMap.has('GYO_GRID')||doc.meta.keyMap.has('GYO_TEXT')||doc.meta.keyMap.has('GYO_TEXT2'))fail();
 let all=doc.items.flatMap(e=>!e.kind&&!e.type?markers(e.text):[]);
 if(new Set(all).size!==all.length||all.some(c=>!index.byId.has(key(c)))||Object.keys(m.notes).length!==all.length||seq.some(c=>!ids.has(index.byId.get(key(c))?.index)))fail();
 let mapping=new Map(seq.map(c=>[c,printableText(c,index)]));if(new Set(mapping.values()).size!==mapping.size||[...mapping.values()].some(t=>text.includes(t)))fail();
 const feet=seq.filter(c=>!index.byId.get(key(c)).end);
 if(feet.length&&!fixed){
  // The bounded footnote case: one short footnote, no multi-column page,
  // no other fixed object on or after this story's first page.
  let first=Math.min(...old.map(x=>x.e.page));
  if(feet.length>8||feet.some(c=>index.byId.get(key(c)).body.length>400)||[m.layout,...Object.values(m.sheets)].some(p=>p.columns!==1||p.regions.length)||doc.items.some((e,i)=>!ids.has(i)&&e.page>=first))fail();
 }
 return {seq,mapping,index,feet,project:s=>Array.from(s,c=>mapping.get(c)??c).join('')};
}
export function validateNoteText(info,text){
 if(!info){if(markers(text).length)fail();return}
 if(JSON.stringify(markers(text))!==JSON.stringify(info.seq)||[...info.mapping.values()].some(t=>text.includes(t)))fail()
}
export function noteViewPosition(info,text,sourcePos){return info.project(text.slice(0,sourcePos)).length}
export function decodeNoteView(info,view,viewPos){
 if(markers(view).length)fail();
 const reverse=new Map([...info.mapping].map(([c,t])=>[t,c]));
 const regex=/⁎?⁽[⁰¹²³⁴⁵⁶⁷⁸⁹]+⁾/g;let text='',at=0,pos=null;
 for(let q of view.matchAll(regex)){let token=q[0],raw=reverse.get(token);if(!raw)fail();let start=q.index,end=start+token.length;
  if(pos===null&&viewPos<=start)pos=text.length+Math.max(0,viewPos-at);
  text+=view.slice(at,start);if(pos===null&&viewPos<end)pos=text.length+(viewPos-start>=token.length/2?1:0);
  text+=raw;at=end;
 }
 if(pos===null)pos=text.length+Math.max(0,viewPos-at);text+=view.slice(at);validateNoteText(info,text);
 // Reject malformed marker fragments (including partial replacement retaining
 // the original token elsewhere). Ordinary superscripts are otherwise allowed.
 if(/[⁽⁾]/.test(text))fail();
 return {text,caret:Math.min(text.length,pos)}
}

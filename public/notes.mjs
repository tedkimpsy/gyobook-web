// Native R54.5 notes_data.h / notes_layout.h / notes_projection.h port.
// Source anchor stays one UTF-16 code unit; rendered labels exist only in proof.
import {openGyo,serializeGyo,makeItem,tailInfo,itemBlock,itemFont} from './gyo.mjs';
import {readDocumentMeta,serializeDocumentMeta,addNote,frames} from './document-meta.mjs';
const BASE=0xe000,MAX=0x18ff,MM=25.4/72;
const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
const key=c=>{let n=c.charCodeAt(0)-BASE;return n>0&&n<=MAX?n:0};
const marker=id=>String.fromCharCode(BASE+id);
const bodyOK=s=>typeof s==='string'&&s.trim().length>0&&s.length<=4000&&!/[\uE001-\uF8FF\x00-\x08\x0b-\x1f]/.test(s);
const copy=d=>openGyo(serializeGyo(d));
const layoutAt=(m,pg)=>m.sheets[pg]??m.layout;
const dims=p=>p.landscape?{w:297,h:210}:{w:210,h:297};
const hasExam=m=>m.exam||Object.keys(m.teacher).length||m.other.some(s=>/^\s*GYO_(?:QANSWER|ANSWERS|EXAM|ROLE)\b/.test(s));
const rich=m=>m.other.some(s=>/^\s*GYO_TEXT2?\s+/.test(s));
function bodyFlow(e){return !e.kind&&!e.type&&(e.idx===-3||e.data.startsWith('flow:'))}
function label(r){return (r.end?'⁎':'')+'⁽'+String(r.number).replace(/\d/g,n=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[+n])+'⁾'}
export function indexNotes(doc,m=readDocumentMeta(doc),omit=()=>false){
 const pos=i=>{let e=doc.items[i],p=layoutAt(m,e.page),f=frames(p),region=f.find(x=>e.y<x.b)?.r??f.at(-1).r,columns=f.filter(x=>x.r===region);let column=columns.find(x=>e.x<x.x+x.w+p.gutter/2)?.c??columns.at(-1).c;return [e.page,region,column,e.y,e.x,i]};
 const cmp=(a,b)=>{let x=pos(a),y=pos(b);for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]-y[i];return 0};
 const ids=doc.items.map((e,i)=>i).filter(i=>{let e=doc.items[i];return !omit(e,i)&&!e.kind&&!e.type&&[...e.text].some(c=>m.notes[key(c)])}).sort(cmp);
 const order=[],byId=new Map();let feet=0,ends=0;
 for(let i of ids)for(let c of doc.items[i].text){let id=key(c),n=m.notes[id];if(!n||byId.has(id))continue;let r={id,index:i,page:doc.items[i].page,end:n.end,number:n.end?++ends:++feet,body:n.body};order.push(r);byId.set(id,r)}
 return {order,byId};
}
export function printableText(text,index){return Array.from(text,c=>index.byId.has(key(c))?label(index.byId.get(key(c))):c).join('')}
function checkEditable(doc,m){assert(!hasExam(m),'시험지·교사용 문서는 보안 검증된 전용 출력 경로에서 처리하세요.');assert(!rich(m),'부분 글자서식의 범위 보존 편집이 필요합니다.')}
function save(doc,m){doc.tail=serializeDocumentMeta(doc,m);return copy(doc)}
export function insertNote(source,index,utf16Offset,body,end=false){
 const doc=copy(source),m=readDocumentMeta(doc);checkEditable(doc,m);assert(typeof end==='boolean'&&bodyOK(body),'비어 있거나 4000자 넘는 주석');
 const e=doc.items[index];assert(e&&!e.kind&&!e.type,'본문 위치를 선택하세요.');
 const bounds=new Set([0,...Array.from(new Intl.Segmenter('ko',{granularity:'grapheme'}).segment(e.text),s=>s.index+s.segment.length)]);
 assert(bounds.has(utf16Offset),'글자 묶음 내부에는 주석을 넣을 수 없습니다.');
 return save(addNote(doc,m,index,utf16Offset,body,end),m);
}
export function alterNote(source,id,body,end){
 const doc=copy(source),m=readDocumentMeta(doc);checkEditable(doc,m);assert(m.notes[id]&&bodyOK(body)&&typeof end==='boolean','유효하지 않은 주석');
 m.notes[id]={id:+id,body,end};return save(doc,m)
}
export function eraseNote(source,id){
 const doc=copy(source),m=readDocumentMeta(doc);checkEditable(doc,m);assert(m.notes[id],'삭제할 주석 없음');
 doc.items=doc.items.map(e=>!e.kind&&!e.type?{...e,text:e.text.replaceAll(marker(id),'')}:e);delete m.notes[id];return save(doc,m)
}
function manual(doc,i,e,p){
 const {w,h}=dims(p),close=(a,b)=>Math.abs(a-b)<=.05;
 if(e.kind||e.group||e.type||e.idx||itemBlock(doc,i)||e.data||!e.text||e.text.length>40||/[\r\n]/.test(e.text))return false;
 if(!close(e.x,w-46)||!close(e.y,h-15)||!close(e.w,27)||!close(e.h,5))return false;
 let t=e.text.normalize('NFKC').toLowerCase().replace(/\s+/g,'').replace(/[−–—]/g,'-');if(/^\(.*\)$|^\[.*\]$|^-.*-$|^·.*·$/.test(t))t=t.slice(1,-1);
 return /^\d{1,4}쪽?(\/\d{1,4}쪽?)?$/.test(t.replace(/^(page|p\.|p|제)/,''));
}
const textbook=m=>m.other.some(s=>/^\s*GYO_STYLE\s+textbook-a4-v1\s*$/.test(s));
const noteHeight=(e,n)=>(1.1+Math.max(0,n-1)*e.step)*e.pt*MM;
const footBottom=(p,m)=>Math.min(dims(p).h-p.bottom,m.folio?dims(p).h-16.5:Infinity)-2;
export function footnoteReservation(doc,meta,pg,refs,measureHeight){
 if(!refs.length)return 0;
 let p=layoutAt(meta,pg),w=dims(p).w-p.left-p.right;
 const height=r=>measureHeight(makeItem({page:pg,x:p.left,y:0,w,h:10,pt:9,step:1.42,bold:0,fg:0x263331,text:String(r.number)+'.  '+r.body}));
 const bodyBottom=dims(p).h-p.bottom;
 return bodyBottom-footBottom(p,meta)+4.1+refs.reduce((sum,r)=>sum+height(r)+.3,0)+1.8*Math.max(0,refs.length-1);
}
const room=(e,space)=>{let first=noteHeight(e,1)+.3;return space<first?0:1+Math.floor((space-first)/(e.step*e.pt*MM))};
const folios=doc=>{let n=0;return Array.from({length:doc.pages},(_,pg)=>doc.items.some(e=>e.page===pg&&e.data==='cover:title')?-1:++n);};
function ensureRows(e,rows){
 assert(Array.isArray(rows)&&rows.every(t=>typeof t==='string')&&rows.join('').replaceAll('\r','')===e.text.replace(/[\r\n]/g,''),'줄배치 원문 불일치');
 return rows.length?rows:[''];
}
export function projectNotes(source,{wrap,only=-1}={}){
 assert(typeof wrap==='function','실측 줄배치 함수 필요');
 const doc=copy(source),m=readDocumentMeta(doc);checkEditable(doc,m);
 const refs=indexNotes(doc,m),items=[],sheets=[],overflow=new Map();
 const wrapRows=(e,i=-1)=>ensureRows(e,wrap(e,i,doc));
 const printable=doc.items.map(e=>!e.kind&&!e.type?{...e,text:printableText(e.text,refs)}:e);
 const entry=(pg,x,y,w,text,pt=9,bold=false)=>{
  let e=makeItem({page:pg,x,y,w,h:10,pt,step:1.42,bold:+bold,fg:0x263331,text});
  e.h=noteHeight(e,wrapRows(e).length)+.3;return e;
 };
 const portion=(e,rows,at,n)=>({...e,text:rows.slice(at,at+n).join('\n'),idx:-1,h:noteHeight(e,n)+.3});
 const foot=new Map(),ends=[];
 const content=r=>String(r.number)+'.  '+r.body;
 for(let r of refs.order){if(r.end){if(only<0)ends.push(content(r));}else if(only<0||r.page===only){if(!foot.has(r.page))foot.set(r.page,[]);foot.get(r.page).push(r)}}
 let body={},pinned={},clash=-1,continued=false,limit=false;
 for(let i=0;i<doc.items.length;i++){
  let e=doc.items[i],pg=e.page,p=layoutAt(m,pg),d=dims(p);
  if(!foot.has(pg)||manual(doc,i,e,p)||e.x+e.w<=p.left||e.x>=d.w-p.right||e.y>=footBottom(p,m)+.2)continue;
  let h=e.h;if(!e.kind&&!e.type)h=Math.max(h,noteHeight(e,wrapRows(printable[i],i).length));
  body[pg]=Math.max(body[pg]??0,e.y+h);if(!bodyFlow(e))pinned[pg]=Math.max(pinned[pg]??0,e.y+h)
 }
 for(let [pg,rows] of foot){
  const p=layoutAt(m,pg),w=dims(p).w-p.left-p.right;
  let y=footBottom(p,m),space=y-Math.max(p.top,body[pg]??0)-4.1;
  const group=rows.map(r=>entry(pg,p.left,0,w,content(r)));let total=group.reduce((a,e)=>a+e.h,0)+1.8*Math.max(0,group.length-1),spill=total>space;
  if(spill){
   const hint=entry(pg,p.left,0,w,'각주가 문서 끝에서 이어집니다.',8);
   if((pinned[pg]??0)>y-4.1-hint.h){if(clash<0)clash=pg;continue}
   continued=true;
   if(space>=hint.h){hint.y=y-hint.h;y=hint.y-1.8;space-=hint.h+1.8;hint.fg=0x465952;items.push(hint)}else space=0
  }
  let shown=[];
  for(let j=0;j<group.length;j++){
   let e=group[j],lines=wrapRows(e),n=spill?Math.min(lines.length,room(e,space)):lines.length;
   if(n){let x=portion(e,lines,0,n);shown.push(x);space-=x.h+1.8}
   if(n===lines.length)continue;
   if(only<0){
    let used=0;for(let i=0;i<n;i++){used+=lines[i].length;if(e.text[used]==='\n')used++}
    if(!overflow.has(pg))overflow.set(pg,[]);overflow.get(pg).push(n?String(rows[j].number)+'. (계속)  '+e.text.slice(used):e.text)
   }
   space=0;
  }
  for(let e of shown.slice().reverse()){e.y=y-e.h;y=e.y-1.8}
  if(shown.length||y<footBottom(p,m)){items.push(makeItem({page:pg,x:p.left,y:y-2.3,w:Math.min(w,28),h:0,pt:9,step:1.42,stroke:.35,kind:3,fg:0x839490}));items.push(...shown)}
 }
 if(clash>=0)return {clash,limit,continued,items,sheets,index:refs,printable};
 if(only>=0||!ends.length&&!overflow.size)return {clash,limit,continued,items,sheets,index:refs,printable};
 const p=m.layout,w=dims(p).w-p.left-p.right,end=footBottom(p,m),printed=folios(doc);let pg=doc.pages-1,y=0,pageNumberBase=printed.filter(n=>n>0).length;
 const section=(heading,notes)=>{
  const newSheet=first=>{
   if(++pg>=2000){limit=true;return false} sheets.push(p.landscape?1:0);y=p.top;
   let t=entry(pg,p.left,y,w,heading+(first?'':' (계속)'),first?17:11,true),lines=wrapRows(t);t=portion(t,lines,0,lines.length);y+=t.h+5;items.push(t);
   if(m.folio){let d=dims(p),tb=textbook(m);items.push(makeItem({page:pg,x:tb?d.w-p.right-27:d.w-46,y:d.h-15,w:27,h:5,pt:9,align:2,bold:tb?0:1,fg:tb?0x4a4a4a:0x161616,idx:-1,text:String(++pageNumberBase).padStart(2,'0')}))}
   return true;
  };
  if(!newSheet(true))return false;
  for(let text of notes){let e=entry(pg,p.left,y,w,text),lines=wrapRows(e);
   for(let at=0;at<lines.length;){let n=Math.min(lines.length-at,room(e,end-y));if(!n){if(!newSheet(false))return false;continue}
    e.page=pg;e.y=y;let it=portion(e,lines,at,n);y+=it.h+1.8;items.push(it);at+=n
   }
  }
  return true
 };
 for(let [page,notes] of overflow)if(!section('각주 이어짐 · 본문 '+(printed[page]>0?printed[page]:page+1)+'쪽',notes))break;
 if(!limit&&ends.length)section('미주',ends);
 return {clash,limit,continued,items,sheets,index:refs,printable}
}
// PDF-only GYO projection. Never write this over the author's GYO.
// Preserve original body records: only visible labels are substituted.
// Host handles original body folio/header/footer; generated note continuation
// folios use native output numbering; avoid duplicating automatic folios.
export function exportNotesProjection(source,{wrap}={}){
 const doc=copy(source),m=readDocumentMeta(doc),p=projectNotes(doc,{wrap});
 assert(p.clash<0,(p.clash+1)+'쪽: 각주 공간 부족 · 본문을 위로 옮기거나 미주로 바꾸세요.');
 assert(!p.limit,'출력 페이지 한도 초과');
 const projected={...doc,pages:doc.pages+p.sheets.length,items:[...p.printable,...p.items]};
 const mm=structuredClone(m);mm.pages=projected.pages;mm.notes={};
 if(p.sheets.length&&m.folio){
  // Continuation folios are explicit; generate original automatic page folios
  // here for this projection and disable general auto-number duplicate.
  const printed=folios(doc);
  for(let pg=0;pg<doc.pages;pg++){
   if(printed[pg]<0)continue;let layout=layoutAt(m,pg),d=dims(layout);
   if(doc.items.some((e,i)=>e.page===pg&&manual(doc,i,e,layout)))continue;
   projected.items.push(makeItem({page:pg,x:d.w-46,y:d.h-15,w:27,h:5,pt:9,align:2,bold:1,fg:0x161616,idx:-1,text:String(printed[pg]).padStart(2,'0')}));
  }
  mm.folio=false;
 }
 for(let i=0;i<p.sheets.length;i++)if(m.layout.landscape||p.sheets[i])mm.sheets[doc.pages+i]=structuredClone(m.layout);
 // Generated explicit folios (only in output projection) must obey the same
 // local/opening/even/odd footer precedence. A {쪽} footer owns numbering.
 projected.items=projected.items.filter((e,i)=>{
  if(i<doc.items.length||e.kind||e.idx!==-1||!/^\d{1,4}$/.test(e.text))return true;
  let l=mm.sheets[e.page]??mm.layout,d=dims(l),x=textbook(m)?d.w-l.right-27:d.w-46;
  if(Math.abs(e.x-x)>.05||Math.abs(e.y-(d.h-15))>.05||Math.abs(e.w-27)>.05||Math.abs(e.h-5)>.05)return true;
  let opening=projected.items.some(q=>q.page===e.page&&q.data==='heading:h1'),f=mm.footers['1:'+e.page]??(opening?mm.footers['0:1']:null)??mm.footers['0:'+(e.page%2?2:3)]??mm.footers['0:0'];
  if(f?.text.includes('{쪽}'))return false;e.idx=0;return true;
 });

 projected.tail=serializeDocumentMeta(projected,mm);return copy(projected)
}

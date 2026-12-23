import {readDocumentMeta as nativeSlotMeta,frames as nativeSlotFrames} from './document-meta.mjs';
import {parseSparkRecord,validateSparkDocument} from './spark-model.mjs';
export const fieldNames=['page','kind','x','y','w','h','pt','step','stroke','bold','align','fg','bg','group','type','idx'];
const ints=new Set(['page','kind','bold','align','fg','bg','group','type','idx']);
export const LIMIT=48_000_000;
export function encode16(s){const b=new Uint8Array(s.length*2);const v=new DataView(b.buffer);for(let i=0;i<s.length;i++)v.setUint16(i*2,s.charCodeAt(i),true);return b;}
function decode16(b){return new TextDecoder('utf-16le',{fatal:true,ignoreBOM:true}).decode(b);}
export class Scanner{
 constructor(s){this.s=s;this.p=0}
 skip(){while(this.p<this.s.length&&/\s/.test(this.s[this.p]))this.p++}
 token(){this.skip();const start=this.p;while(this.p<this.s.length&&!/\s/.test(this.s[this.p]))this.p++;if(this.p===start)throw Error('파일 끝에서 항목이 끊어졌습니다.');return this.s.slice(start,this.p)}
 number(){const t=this.token();if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(t)||!Number.isFinite(Number(t)))throw Error('숫자 형식 오류');return Number(t)}
 q(){this.skip();if(this.s[this.p++]!=='"')throw Error('따옴표 형식 오류');let out='';while(this.p<this.s.length){const ch=this.s[this.p++];if(ch==='"')return out;if(ch==='\\'){if(this.p===this.s.length)throw Error('문자열 끝 오류');out+=this.s[this.p++]}else out+=ch;}throw Error('문자열이 닫히지 않았습니다.')}
}
export function quote(s){return '"'+String(s).replaceAll('\\','\\\\').replaceAll('"','\\"')+'"'}
function recordsTail(t){
 const rows=[];let start=0,inQuote=false,esc=false;
 for(let i=0;i<t.length;i++){let c=t[i];if(esc){esc=false;continue}if(inQuote&&c==='\\'){esc=true;continue}if(c==='"'){inQuote=!inQuote;continue}if(c==='\n'&&!inQuote){const line=t.slice(start,i+1);if(line.trim())rows.push(line);start=i+1}}
 if(t.slice(start).trim())rows.push(t.slice(start));return rows
}
export const indexedRecordPattern=k=>k==='GYO_SPARK_CELL'?/^(\s*GYO_SPARK_CELL\s+[12]\s+)(\d+)(?=\s)/:/^(\s*\S+\s+)(\d+)(?=\s|$)/;
export function remapIndexedRecord(line,index){if(!Number.isInteger(index)||index<0)throw Error('Invalid metadata index');let k=line.trimStart().split(/\s+/,1)[0],m=indexedRecordPattern(k).exec(line);if(!m)throw Error('Invalid metadata record: '+k);return line.replace(indexedRecordPattern(k),(_a,p)=>p+index)}
export function tailInfo(tail){
 const meta={rows:[],keyMap:new Map(),objectMap:new Map(),sheet:new Map(),layout:null};
 for(const line of recordsTail(tail)){const s=new Scanner(line);let k;try{k=s.token()}catch{continue}const entry={k,line};meta.rows.push(entry);if(!meta.keyMap.has(k))meta.keyMap.set(k,[]);meta.keyMap.get(k).push(line);
 const idxKeys=new Set(['GYO_GENOGRAM','GYO_SPARK_CELL','GYO_FILL_COLUMN','GYO_QORD','GYO_QANSWER','GYO_KWORD','GYO_SIZED','GYO_ROLE','GYO_TYPO','GYO_FONT','GYO_COLUMN_END','GYO_CELL','GYO_BLOCK','GYO_GAP','GYO_TEXT','GYO_TEXT2','GYO_BOOKREF']);
 try{
 if(k==='GYO_SPARK_CELL'){let d=parseSparkRecord(line);entry.id=d.index;if(!meta.objectMap.has(d.index))meta.objectMap.set(d.index,new Map());meta.objectMap.get(d.index).set(k,line);}else if(idxKeys.has(k)){let id=s.number();entry.id=id;if(!meta.objectMap.has(id))meta.objectMap.set(id,new Map());let m=meta.objectMap.get(id);m.set(k,line);}
 if(k==='GYO_LAYOUT'||k==='GYO_LAYOUT_H'||k==='GYO_SHEET'||k==='GYO_SHEET_H'){
 const pg=k.startsWith('GYO_SHEET')?s.number():-1;const l={left:s.number(),right:s.number(),top:s.number(),bottom:s.number(),gap:s.number(),gutter:s.number(),columns:s.number(),landscape:k.endsWith('_H')};if(pg<0)meta.layout=l;else meta.sheet.set(pg,l);
 }
 }catch(e){if(k==='GYO_SPARK_CELL')throw e}
 }
 return meta;
}
export function layout(doc,pg){let sheet=doc.meta.sheet.get(pg);if(sheet)return sheet;let start=doc.meta.keyMap.get('GYO_EXAM_START')?.[0]?.trim().match(/^GYO_EXAM_START (\d+)$/),exam=doc.meta.keyMap.get('GYO_EXAM')?.[0]?.trim().match(/^GYO_EXAM ([12]) /);if(exam&&(doc.meta.keyMap.get('GYO_TEACHER_PAGE')??[]).some(r=>new RegExp('^GYO_TEACHER_PAGE '+pg+' [01]$').test(r.trim())))return {left:19,right:19,top:25,bottom:25,gap:4,gutter:8,columns:1,landscape:false};if(start&&exam&&+start[1]>0&&pg>=+start[1])return {left:14,right:14,top:30.5,bottom:22,gap:6,gutter:8,columns:+exam[1],landscape:false};return doc.meta.layout||{left:19,right:19,top:25,bottom:25,gap:4,gutter:8,columns:1,landscape:false}}
export function dimensions(doc,pg){return layout(doc,pg).landscape?{w:297,h:210}:{w:210,h:297}}
export function itemMeta(doc,i,k){return doc.meta.objectMap.get(i)?.get(k)}
export function itemFont(doc,i){const line=itemMeta(doc,i,'GYO_FONT');if(!line)return 'Pretendard';try{let s=new Scanner(line);s.token();s.number();return s.q().replace(/^Pretendard(?: .*)?$/,'Pretendard')}catch{return 'Pretendard'}}
export function itemBlock(doc,i){const line=itemMeta(doc,i,'GYO_BLOCK');if(!line)return 0;try{let s=new Scanner(line);s.token();s.number();return s.number()}catch{return 0}}
export function pageVisible(doc,i){const e=doc.items[i];if(!e)return false;return e.w>0&&(e.h>0||e.kind===3||e.kind===4)}
export function parseGyo(input){
 const bytes=input instanceof Uint8Array?input:new Uint8Array(input);
 if(bytes.byteLength<10||bytes.byteLength>LIMIT||bytes.byteLength%2)throw Error('GYO 파일 길이가 올바르지 않습니다.');
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);const magic=decode16(bytes.subarray(0,10));if(magic!=='GYO1 '&&magic!=='GYO2 ')throw Error('GYO1 또는 GYO2 파일만 열 수 있습니다.');
 let end=bytes.length;const images=[];let trailer=new Uint8Array();
 if(magic==='GYO2 '){
  let pos=10;while(pos<bytes.length&&view.getUint16(pos,true)!==0)pos+=2;
  if(pos+8>bytes.length||view.getUint16(pos+2,true)!==0x4749)throw Error('GYO2 이미지 표가 손상되었습니다.');
  end=pos;trailer=bytes.slice(pos);pos+=4;const n=view.getUint32(pos,true);pos+=4;
  if(n<1||n>5000)throw Error('이미지 개수 오류');
  for(let i=0;i<n;i++){if(pos+4>bytes.length)throw Error('이미지 길이 오류');const len=view.getUint32(pos,true);pos+=4;if(!len||len>16_000_000||pos+len+(len%2)>bytes.length)throw Error('이미지 길이 오류');const b=bytes.slice(pos,pos+len);pos+=len+(len%2);const mime=b[0]===0x89&&b[1]===0x50&&b[2]===0x4e&&b[3]===0x47?'image/png':b[0]===0xff&&b[1]===0xd8?'image/jpeg':null;if(!mime)throw Error('PNG/JPEG가 아닌 이미지');images.push({bytes:b,mime})}
  if(pos!==bytes.length)throw Error('이미지 표 뒤의 알 수 없는 데이터');
 }
 const text=decode16(bytes.subarray(0,end));if(text.includes('\0'))throw Error('본문 NUL 오류');
 const sc=new Scanner(text);const family=sc.token();const pages=sc.number(),count=sc.number();
 if(!Number.isInteger(pages)||pages<1||pages>2000||!Number.isInteger(count)||count<0||count>100000)throw Error('페이지 또는 요소 수 오류');
 const header=text.slice(0,sc.p);let items=[];
 for(let i=0;i<count;i++){
  const recordStart=sc.p,e={};for(const name of fieldNames){e[name]=sc.number();if(ints.has(name)&&!Number.isInteger(e[name]))throw Error('정수 필드 오류')}
  e.data=sc.q();e.text=sc.q();e.raw=text.slice(recordStart,sc.p);e.original=JSON.stringify(fieldNames.map(k=>e[k]).concat([e.data,e.text]));
  if(e.page<0||e.page>=pages||e.kind<0||e.kind>10||e.group<0||e.group>2e9||e.type<0||e.kind===5&&(!/^[1-9]\d*$/.test(e.data)||Number(e.data)>images.length||e.text!==''))throw Error('개체 필드 또는 이미지 참조 오류');
  items.push(e)
 }
 const tail=text.slice(sc.p);return validateSparkDocument({family,pages,originalPages:pages,originalCount:count,header,items,tail,meta:tailInfo(tail),images,trailer,originalBytes:bytes.slice(),imported:true});
}
function record(e){return '\n'+fieldNames.map(k=>String(e[k])).join(' ')+' '+quote(e.data)+' '+quote(e.text)}
function makeImageTable(images){if(!images.length)return new Uint8Array();let total=8+images.reduce((n,x)=>n+4+x.bytes.length+(x.bytes.length%2),0);let out=new Uint8Array(total),v=new DataView(out.buffer);v.setUint16(0,0,true);v.setUint16(2,0x4749,true);v.setUint32(4,images.length,true);let p=8;for(const im of images){v.setUint32(p,im.bytes.length,true);p+=4;out.set(im.bytes,p);p+=im.bytes.length+(im.bytes.length%2)}return out}
export function serializeGyo(doc){
 if(doc.tail?.includes('GYO_SPARK_CELL'))validateSparkDocument({...doc,meta:tailInfo(doc.tail)});
 const family=doc.images.length?'GYO2':'GYO1';const exact=doc.items.every(e=>e.raw&&e.original===JSON.stringify(fieldNames.map(k=>e[k]).concat([e.data,e.text])));
 const hdr=doc.originalPages===doc.pages&&doc.originalCount===doc.items.length&&doc.family===family?doc.header:family+' '+doc.pages+' '+doc.items.length;
 const t=hdr+doc.items.map(e=>e.raw&&e.original===JSON.stringify(fieldNames.map(k=>e[k]).concat([e.data,e.text]))?e.raw:record(e)).join('')+(doc.tail||'\n');
 const b=encode16(t),tr=doc.images.length?(doc.trailer?.length&&doc.images.length===doc.originalImageCount?doc.trailer:makeImageTable(doc.images)):new Uint8Array();
 const out=new Uint8Array(b.length+tr.length);out.set(b);out.set(tr,b.length);if(out.length>LIMIT)throw Error('문서 한도 48MB 초과');return out;
}
export function openGyo(bytes){let doc=parseGyo(bytes);doc.originalImageCount=doc.images.length;return doc}
export function blank(){return {family:'GYO1',pages:1,originalPages:0,originalCount:-1,originalImageCount:0,items:[],tail:'\nGYO_FOLIO 1\n',meta:tailInfo('\nGYO_FOLIO 1\n'),images:[],trailer:new Uint8Array(),imported:false}}
export function makeItem(o={}){return {page:0,kind:0,x:19,y:25,w:172,h:18,pt:11.5,step:1.55,stroke:.55,bold:0,align:0,fg:0x161616,bg:-1,group:0,type:0,idx:0,data:'',text:'',...o}}
export function newGroup(doc){return Math.max(0,...doc.items.map(e=>e.group))+1}
export function appendItem(doc,e){if(doc.items.length>=100000)throw Error('최대 개체 수 초과');doc.items.push(e);return doc.items.length-1}
const nativeMetadataKeys=new Set(['GYO_ANSWERS', 'GYO_BLOCK', 'GYO_BOOKREF', 'GYO_CELL', 'GYO_COLUMN_END', 'GYO_DESIGN', 'GYO_EXAM', 'GYO_EXAM_START', 'GYO_FILL_COLUMN', 'GYO_FOLIO', 'GYO_FONT', 'GYO_FOOTER', 'GYO_GAP', 'GYO_GENOGRAM', 'GYO_GRID', 'GYO_KWORD', 'GYO_LAYOUT', 'GYO_LAYOUT_H', 'GYO_MASTER', 'GYO_NOTE', 'GYO_QANSWER', 'GYO_QORD', 'GYO_ROLE', 'GYO_SHEET', 'GYO_SHEET_H', 'GYO_SIZED', 'GYO_SKIN', 'GYO_SPARK_CELL', 'GYO_STYLE', 'GYO_TEACHER_PAGE', 'GYO_TEXT', 'GYO_TEXT2', 'GYO_TYPO']);
export function unknownMetadata(doc){return [...doc.meta.keyMap.keys()].filter(k=>!nativeMetadataKeys.has(k));}
export function unknownMetadataMessage(doc){const keys=unknownMetadata(doc);return keys.length?`지원하지 않는 GYO 메타데이터 (${keys.join(", ")})가 있습니다. 원본 GYO 열기·저장은 가능하지만 편집 및 PDF/Typst 내보내기는 차단됩니다. 원본 Windows 교재공방에서 확인하세요.`:"";}
export function assertKnownMetadata(doc){const reason=unknownMetadataMessage(doc);if(reason)throw Error(reason);}
export function editReason(doc,i,operation='text'){
 const unknown=unknownMetadataMessage(doc);if(unknown)return unknown;
 const e=doc.items[i],m=doc.meta.objectMap.get(i);if(!e)return '선택된 요소 없음';
 if(operation==='text'&&e.kind!==0)return '텍스트 요소가 아닙니다.';
 if(m?.has('GYO_TEXT')||m?.has('GYO_TEXT2'))return '부분 글자 서식의 안전한 편집은 아직 지원하지 않습니다.';
 if(m?.has('GYO_BOOKREF')||(operation==='text'&&m?.has('GYO_SPARK_CELL'))||m?.has('GYO_QORD')||m?.has('GYO_QANSWER')||m?.has('GYO_GENOGRAM'))return '연결된 원본 메타데이터를 보호하기 위해 이 개체는 읽기 전용입니다.';
 if(doc.meta.keyMap.has('GYO_NOTE'))return '각주/미주 위치 정보가 있는 문서는 본문 안전을 위해 읽기 전용입니다.';
 if(operation==='move'&&doc.imported&&itemBlock(doc,i)>0)return '자동 배치 블록은 직접 이동할 수 없습니다.';
 if(e.data.startsWith('flow:continued')||m&&itemBlock(doc,i)>0&&m.get('GYO_BLOCK')?.trim().split(/\s+/)[3]==='1')return '여러 페이지 연결 블록 편집은 아직 지원하지 않습니다.';
 return ''
}
export function parseSocial(text){const sc=new Scanner(text);if(sc.token()!=='SOCIAL1')throw Error('알 수 없는 차트 형식');const kind=sc.number(),mode=sc.number(),title=sc.q(),xLabel=sc.q(),yLabel=sc.q(),optionCount=sc.number(),rowCount=sc.number();if(optionCount<0||optionCount>24||rowCount<1||rowCount>1024)throw Error('차트 개수 오류');const options={};for(let i=0;i<optionCount;i++){const k=sc.q();if(Object.hasOwn(options,k))throw Error('중복 옵션');options[k]=sc.q()}const rows=[];for(let i=0;i<rowCount;i++){let n=sc.number();if(n<1||n>8)throw Error('차트 열 수 오류');let r=[];for(let k=0;k<n;k++)r.push(sc.q());rows.push(r)}sc.skip();if(sc.p!==text.length)throw Error('차트 꼬리 데이터 오류');return {kind,mode,title,xLabel,yLabel,options,rows}}
export function encodeSocial(s){let keys=Object.keys(s.options).sort();return ['SOCIAL1 '+s.kind+' '+s.mode+' '+quote(s.title)+' '+quote(s.xLabel)+' '+quote(s.yLabel)+' '+keys.length+' '+s.rows.length,...keys.map(k=>quote(k)+' '+quote(s.options[k])),...s.rows.map(row=>row.length+' '+row.map(quote).join(' '))].join('\n')+'\n'}
export function addImage(doc,b,mime,w,h,pg,x,y){const n=doc.images.length;doc.images.push({bytes:b,mime});return appendItem(doc,makeItem({page:pg,kind:5,x,y,w,h,data:String(n+1)}))}
export function hex(c){return c<0?'transparent':'#'+Math.round(c).toString(16).padStart(6,'0').slice(-6)}
// Append-only placement cannot shift an existing destination object or image ID.
// Admit only the two native indexed records whose ownership is checked here;
// keep source, reference, exam, note, role and unknown-metadata guards unchanged.
function validatePlacementDestExtras(dest){
 const seen=new Set();
 for(const row of tailInfo(dest.tail).rows){
  if(row.k==='GYO_SKIN'||row.k==='GYO_ROLE'){
   const invalid=()=>{throw Error('Invalid style metadata')}; const sc=new Scanner(row.line);sc.token();const id=sc.number(),key=row.k+':'+id;
   if(!Number.isSafeInteger(id)||seen.has(key))invalid();seen.add(key);
   if(row.k==='GYO_SKIN'){const pt=sc.number(),step=sc.number(),fg=sc.number(),bold=sc.number(),face=sc.q();if(id<1||id>8||pt<6||pt>48||step<1.05||step>3||!Number.isInteger(fg)||fg<0||fg>0xffffff||![0,1].includes(bold)||face.length>96||/[\x00-\x1f"\\\x7f]/.test(face))invalid()}
   else{const role=sc.number(),e=dest.items[id];if(!e||e.kind||e.type||e.idx!==-3||!Number.isInteger(role)||role<1||role>5)invalid()}
   sc.skip();if(sc.p!==row.line.length)invalid();continue;
  }
  if(row.k!=='GYO_SIZED'&&row.k!=='GYO_GENOGRAM')continue;
  const invalid=()=>{throw Error('기존 개체의 크기 또는 가계도 정보가 손상되어 삽입할 수 없습니다. 원본 문서를 확인하세요.')};
  const pattern=indexedRecordPattern(row.k),match=pattern.exec(row.line);
  if(!match)invalid();const id=Number(match[2]),key=row.k+':'+id;
  if(!Number.isSafeInteger(id)||id<0||id>=dest.items.length||seen.has(key))invalid();seen.add(key);
  const sc=new Scanner(row.line);sc.token();sc.number();
  if(row.k==='GYO_GENOGRAM'){
   const item=dest.items[id],image=Number(item.data);let model;
   try{model=sc.q()}catch{invalid()}
   if(item.kind!==5||!Number.isSafeInteger(image)||image<1||image>dest.images.length||!/^GYOGEN\t1(?:\r?\n|$)/.test(model))invalid();
  }
  sc.skip();if(sc.p!==row.line.length)invalid();
 }
}
export function nativeInsertionFrames(doc,page){if(!Number.isInteger(page)||page<0||page>=doc.pages)throw Error("잘못된 페이지");let m=nativeSlotMeta(doc),p=m.sheets[page]??m.layout;return nativeSlotFrames(p).map(f=>({...f,gap:p.gap}))}
export function insertTemplatePage(dest,src,blockPage=null,{forceNew=false,nativeSlot=null,advancedAppend=false}={}){
 if(dest.meta.keyMap.has('GYO_GRID')&&(src.meta.keyMap.has('GYO_TEXT')||src.meta.keyMap.has('GYO_TEXT2')))throw Error('다단 그리드의 부분 글자 서식은 안전하게 출력할 수 없습니다.');
 if((blockPage!==null&&src.pages!==1)||src.meta.rows.some(r=>!['GYO_FOLIO','GYO_BLOCK','GYO_FONT','GYO_TYPO','GYO_KWORD','GYO_CELL','GYO_SPARK_CELL','GYO_TEXT','GYO_TEXT2','GYO_LAYOUT','GYO_LAYOUT_H','GYO_SHEET','GYO_SHEET_H'].includes(r.k)))throw Error('페이지 삽입을 지원하지 않는 원본입니다.');
 if(dest.meta.rows.some(r=>!['GYO_FOLIO','GYO_BLOCK','GYO_FONT','GYO_TYPO','GYO_KWORD','GYO_CELL','GYO_SPARK_CELL','GYO_TEXT','GYO_TEXT2','GYO_LAYOUT','GYO_LAYOUT_H','GYO_SHEET','GYO_SHEET_H','GYO_GRID','GYO_SIZED','GYO_GENOGRAM','GYO_SKIN','GYO_ROLE'].includes(r.k)&&!(advancedAppend===true&&blockPage===null&&forceNew===true&&dest.items.length&&['GYO_NOTE','GYO_BOOKREF','GYO_DESIGN','GYO_MASTER','GYO_FOOTER'].includes(r.k))))throw Error('현재 문서의 고급 조판 속성을 보존하기 위해 새 문서에서 서식을 여세요.');
 validatePlacementDestExtras(dest);
 const d=openGyo(serializeGyo(dest));const off=d.items.length,g0=Math.max(0,...d.items.map(e=>e.group)),pg=blockPage===null?(d.items.length||forceNew?d.pages:0):blockPage,io=d.images.length;let dx=0,dy=0;if(blockPage!==null){if(pg<0||pg>=d.pages)throw Error("잘못된 페이지");let l=layout(d,pg),dim=dimensions(d,pg),visible=src.items.filter(e=>e.w>0||e.h>0);let left=Math.min(...visible.map(e=>e.x)),top=Math.min(...visible.map(e=>e.y)),right=Math.max(...visible.map(e=>e.x+e.w)),bottom=Math.max(...visible.map(e=>e.y+e.h)),y=Math.max(l.top,...d.items.filter(e=>e.page===pg&&(e.w>0||e.h>0)).map(e=>e.y+e.h+l.gap));if(nativeSlot!==null){
  if(!Number.isInteger(nativeSlot.r)||!Number.isInteger(nativeSlot.c))throw Error('삽입할 단을 선택하세요.');
  let f=nativeInsertionFrames(d,pg).find(q=>q.r===nativeSlot.r&&q.c===nativeSlot.c);
  const sl=layout(src,0),sd=dimensions(src,0),sw=sd.w-sl.left-sl.right;
  if(!f||Math.abs(sw-f.w)>.055)throw Error('선택한 단의 너비에 맞는 원본 도해가 없습니다.');
  if(left<sl.left-.06||right>sl.left+sw+.06||top<sl.top-.06)throw Error('원본 도해가 단 경계를 넘습니다.');
  const yy=Math.max(f.y,...d.items.filter(e=>e.page===pg&&(e.w>0||e.h>0)&&e.x+e.w>f.x+.01&&e.x<f.x+f.w-.01&&e.y+e.h>f.y+.01&&e.y<f.b-.01).map(e=>e.y+e.h+f.gap));
  if(yy+bottom-sl.top>f.b+.01)throw Error('선택한 단에 공간이 부족합니다. 다른 단 또는 빈 쪽을 선택하세요.');
  dx=f.x-sl.left;dy=yy-sl.top;
 }else{if(right-left>dim.w-l.left-l.right+.01||y+bottom-top>dim.h-l.bottom+.01)throw Error("현재 쪽의 여백이 부족합니다. 페이지 삽입을 선택하세요.");dx=l.left-left;dy=y-top;}}if(blockPage===null)d.pages=Math.max(d.pages,pg+src.pages);
 for(let im of src.images)d.images.push(im);
 for(let e of src.items)d.items.push({...e,page:pg+e.page,x:e.x+dx,y:e.y+dy,group:e.group?e.group+g0:0,data:e.kind===5?String(Number(e.data)+io):e.data,raw:undefined,original:undefined});
 for(let row of src.meta.rows){if(!['GYO_BLOCK','GYO_FONT','GYO_TYPO','GYO_KWORD','GYO_CELL','GYO_SPARK_CELL','GYO_TEXT','GYO_TEXT2'].includes(row.k))continue;if(row.id===undefined||row.id<0||row.id>=src.items.length)throw Error('서식 메타데이터 인덱스 오류');d.tail+='\n'+remapIndexedRecord(row.line.trim(),row.id+off)+'\n'}
 if(blockPage===null)for(let j=0;j<src.pages;j++){let l=layout(src,j);d.tail+='\nGYO_SHEET'+(l.landscape?'_H':'')+' '+(pg+j)+' '+[l.left,l.right,l.top,l.bottom,l.gap,l.gutter,l.columns].join(' ')+'\n';}return {doc:openGyo(serializeGyo(d)),page:pg}
}

export function nativeTypo(doc,i,e){let meta=itemMeta(doc,i,'GYO_TYPO'),mode=0;if(meta){let a=meta.trim().split(/\s+/);mode=Number(a[2])&15}return {weight:e.bold?'700':mode===1?'600':mode===2?'500':'400',tracking:mode===1?'-.014em':mode===2?'.017em':'normal'}}

// A common renderer/edit eligibility test. Protected, structured, rich and mixed documents retain their established wrapping.
export function selectivePlainModel(d,i){let e=d.items[i];if(!e||e.kind!==0||e.type||e.group||Math.abs(itemBlock(d,i))!==0||d.meta.objectMap.has(i)||d.images.length||[...d.meta.keyMap.keys()].some(k=>!['GYO_LAYOUT','GYO_LAYOUT_H','GYO_FOLIO'].includes(k)))return false;let flow=/^webflow:v1:[0-9a-f-]{36}$/.test(e.data);return !flow||d.items.every(q=>q.kind===0&&q.data===e.data&&!q.type&&!q.group)}

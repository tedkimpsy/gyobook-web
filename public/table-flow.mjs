import {explicitNativeGap,nativeGapValue} from './structured-gap.mjs';
// R54.5 portable compound/table fit and transactional physical-frame flow.
// Uses existing verified native GRID680 builder instead of a parallel format.
import {openGyo,serializeGyo,makeItem,itemBlock,itemMeta,tailInfo,itemFont} from './gyo.mjs';
import {layout as mindLayout,decodeGroup} from './mindmap-model.mjs';
import {readDocumentMeta,serializeDocumentMeta,frames} from './document-meta.mjs';
import {nativeTable,buildNativeTable} from './native-table.mjs';
const assert=(ok,msg)=>{if(!ok)throw Error(msg)},clone=x=>structuredClone(x),MM=25.4/72,pad=2.5,paragraphGap=10*1.7*MM;
const dim=p=>p.landscape?{w:297,h:210}:{w:210,h:297};
const A=(p,idx)=>({...p,sourceIndex:idx});
const need=(e,wrap,doc)=>{let rows=wrap(e,e.sourceIndex??-1,doc);assert(Array.isArray(rows)&&rows.join('')===e.text.replace(/[\r\n]/g,''),'텍스트 줄배치가 원문을 변경했습니다.');return (1.1+Math.max(0,rows.length-1)*e.step)*e.pt*MM};
const openText=(e,x,y,w,wrap,doc)=>{assert(w>=5,'텍스트 폭 부족');e.x=x;e.y=y;e.w=w;e.h=Math.max(1,need(e,wrap,doc)+.28);return y+e.h};
const rule=(e,x,y,w)=>{assert(e.kind===3,'표 구분선 형식');e.x=x;e.y=y;e.w=w;e.h=0};
const vAlign=e=>Math.max(0,Math.min(2,e.vertical??1));
const marked=e=>e.data==='textbook:block:1';
export function fitMarkedTable(input,id,w,wrap,doc){
 const cols=id===103?2:3,v=input.map(clone);assert([103,104].includes(id)&&v.length===(id===103?8:17)&&v.every(marked),'원본 교재 표 형식이 아닙니다.');assert(Number.isFinite(w)&&w>=(id===104?54:38)&&w<=297.001,'표의 최소 너비를 확인하세요.');
 let edges=cols===2?[0,.28,1]:[0,.21,.605,1];
 for(let j=1;j<cols;j++){let e=v[(cols===2?0:1)+j-1];if(e.columnEnd)edges[j]=e.columnEnd}
 let y=0,i=0,rows=cols+1;
 for(let r=0;r<rows;r++){if(r||cols===3)rule(v[i++],0,y,w);let begin=i,h=0;for(let j=0;j<cols;j++,i++){assert(v[i].kind===0,'표 텍스트 셀 형식');openText(v[i],edges[j]*w+pad,y+pad,(edges[j+1]-edges[j])*w-2*pad,wrap,doc);h=Math.max(h,v[i].h)}for(let j=begin;j<i;j++)v[j].y+=.5*vAlign(v[j])*(h-v[j].h);y+=2*pad+h}
 if(cols===3)rule(v[i],0,y,w);
 return{parts:v,height:y};
}
export function fitMarkedBox(input,id,w,wrap,doc){
 let v=input.map(clone);assert([105,106,107].includes(id)&&v.length===(id===105?4:3)&&v[0].kind===1&&v.every(marked),'원본 박스 형식이 아닙니다.');assert(w>=38,'박스 폭 부족');
 let x=0,y=0,inside=w,hh=1,pp=2;
 if(id===105){if(w>=110){x=w*.7;inside=w-x;openText(v[1],0,0,x-paragraphGap,wrap,doc)}else y=openText(v[1],0,0,w,wrap,doc)+paragraphGap;hh=2;pp=3}
 let next=openText(v[hh],x+pad,y+pad,inside-2*pad,wrap,doc),bottom=openText(v[pp],x+pad,next+paragraphGap,inside-2*pad,wrap,doc);Object.assign(v[0],{x,y,w:inside,h:bottom-y+pad});
 // Original optical padding leaves room only within each cell's own half.
 if(id===105||id===106)for(let j of [hh,pp]){let e=v[j],home=v[0].y+pad+(j===hh?0:v[hh].h+paragraphGap),room=Math.min(1.55,Math.max(0,v[0].y+v[0].h-home-e.h-.8));e.y=home+(vAlign(e)-1)*room}
 return{parts:v,height:Math.max(...v.map(e=>e.y+e.h))}
}
// Source SplitTable tags. Joining confirms that repeated comparison headings
// are byte-equivalent, never duplicates a user row.
export function joinMarkedTable(fragments,id){
 assert([103,104].includes(id)&&fragments.length>0,'Invalid table fragments');let v=fragments[0].map(clone),total=id===104?17:8;
 if(v.length===total){assert(fragments.length===1,'Extra table fragments');return v}
 assert(v[0].idx===-16010,'첫 표 조각이 없습니다.');
 for(let f of fragments.slice(1)){assert(f[0].idx===-16011,'표 이어짐 표식 오류');if(id===104){for(let i=1;i<=3;i++)assert(['text','pt','step','fg','bold','align','vertical'].every(k=>f[i][k]===v[i][k]),'이어진 비교표의 머리글이 일치하지 않습니다.');v.push(...f.slice(5).map(clone))}
 else{assert(f.length===3||f.length===6,'용어 표 조각 오류');let q=f.map(clone);q[0].idx=0;v.push(...q)}}
 assert(v.length===total,'이어진 표 행이 모두 존재하지 않습니다.');v[0].idx=0;return v
}
function legacyFragment(fitted,id,first,last,frame,group,page){
 const v=fitted.parts,cmp=id===104,header=cmp?v[4].y-v[0].y:0,termsEnd=Math.max(v[6]?.y+v[6]?.h,v[7]?.y+v[7]?.h)+pad;
 const start=r=>cmp?(r+1)*4:r?r*3-1:0;
 const y=r=>cmp?v[start(r)].y:r===0?0:r===3?termsEnd:v[start(r)].y;
 const h=header+y(last)-y(first);let parts=[];
 const add=(i,top)=>{let e=clone(v[i]);Object.assign(e,{x:e.x+frame.x,y:top,page,group,flowFitWidth:frame.w});if(!parts.length)e.idx=first===0?-16010:-16011;parts.push(e)};
 if(cmp)for(let i=0;i<4;i++)add(i,frame.y+v[i].y-v[0].y);
 for(let i=start(first);i<start(last)+(cmp?1:0);i++)add(i,frame.y+header+v[i].y-y(first));
 return {parts,height:h}
}
// Each slot describes materialized page/column frame. Atomic custom tables,
// split 103/104 rows, and 105–107 compounds use their original distinct rules.
export function placeLegacyTable(parts,id,slots,{wrap,doc,group}){
 let first=0,out=[];for(let f of slots){
  let fitted=fitMarkedTable(parts,id,f.w,wrap,doc);
  if(first===0&&fitted.height<=f.b-f.y+.000001)return[{parts:fitted.parts.map(e=>({...e,page:f.page,x:e.x+f.x,y:e.y+f.y,group,flowFitWidth:f.w})),height:fitted.height,page:f.page,frame:f}];
  let end=first;for(let last=first+1;last<=3;last++){let q=legacyFragment(fitted,id,first,last,f,group,f.page);if(q.height<=f.b-f.y+.000001)end=last;else break}
  if(end===first)continue;let q=legacyFragment(fitted,id,first,end,f,group,f.page);out.push({...q,page:f.page,frame:f});first=end;if(first===3)return out
 }
 throw Error('표의 한 행이 한 단보다 길거나 현재 구획에 들어가지 않습니다. 내용을 나눠 주세요.')
}
function pageShiftMap(m,from,n){for(let k of ['masters','footers'])m[k]=Object.fromEntries(Object.entries(m[k]).map(([key,v])=>v.local&&v.id>=from?['1:'+(v.id+n),{...v,id:v.id+n}]:[key,v]));m.sheets=Object.fromEntries(Object.entries(m.sheets).map(([pg,p])=>[+pg>=from?+pg+n:+pg,p]))}
function metadataRows(doc){return doc.meta.rows.map(r=>({k:r.k,line:r.line,id:r.id}))}
const allowedIndexed=new Set(['GYO_FONT','GYO_BLOCK','GYO_KWORD','GYO_GAP','GYO_TYPO','GYO_SIZED','GYO_CELL','GYO_COLUMN_END','GYO_FILL_COLUMN']);
function safety(m){assert(!m.exam&&!Object.keys(m.teacher).length&&!Object.keys(m.notes).length&&!m.other.some(s=>{let k=s.trimStart().split(/\s+/,1)[0];return k&&!allowedIndexed.has(k)&&!['GYO_STYLE','GYO_SKIN','GYO_DESIGN'].includes(k)}),'연결된 주석·시험지·특수 블록은 원본 호스트의 전체 범위 조판이 필요합니다.')}
function readCellMeta(doc,i,e){return {...e,sourceIndex:i,vertical:Number(itemMeta(doc,i,'GYO_CELL')?.trim().split(/\s+/).at(-1)??1),columnEnd:Number(itemMeta(doc,i,'GYO_COLUMN_END')?.trim().split(/\s+/).at(-1)??0)}}
// Local table/compound growth reflows the following ordinary body and supported
// compounds in order; page insertion preserves unrelated existing pages.
// Reopen a native tagged comparison/term table as one logical table before
// editing. Repeated header cells are verified and collapsed, including their
// styling. Only continuation-only pages may be removed; no unrelated authored
// page content is silently relocated or deleted.
function joinedLegacyEdit(source,index,opts){let target=source.items[index],id=Math.abs(itemBlock(source,index));if(!target||![103,104].includes(id)||target.group<=0)return null;let members=source.items.map((e,i)=>({e,i})).filter(x=>x.e.group===target.group),has=members.some(({e})=>e.idx===-16010||e.idx===-16011);if(!has)return null;assert(members.every(({e,i})=>itemBlock(source,i)===id&&marked(e)),'연결 표의 원본 블록 정보가 일치하지 않습니다.');let fragments=[];
 for(let {e,i} of members){if(e.idx===-16010||e.idx===-16011)fragments.push([]);assert(fragments.length,'연결 표의 시작 표시가 없습니다.');fragments.at(-1).push(readCellMeta(source,i,e))}
 assert(fragments.length>=2&&fragments[0][0].idx===-16010&&fragments.slice(1).every(f=>f[0].idx===-16011),'연결 표의 순서를 확인할 수 없습니다.');const first=fragments[0][0],page=first.page,last=Math.max(...members.map(({e})=>e.page));assert(fragments.every((f,j)=>f.every(e=>e.page===f[0].page)&&(!j||f[0].page>=fragments[j-1][0].page)),'연결 표 쪽 순서가 잘못되었습니다.');
 let m=readDocumentMeta(source);safety(m);const removed=new Set(members.map(x=>x.i)),carry=[];for(let pg=page+1;pg<=last;pg++){let extra=source.items.map((e,i)=>({e,i})).filter(x=>x.e.page===pg&&!removed.has(x.i));if(extra.length){let l=m.sheets[pg]??m.layout,bottom=Math.max(...members.filter(x=>x.e.page===pg).map(x=>x.e.y+x.e.h));assert(pg===last&&l.columns===1&&!l.regions.length&&extra.every(({e,i})=>!e.kind&&!e.type&&e.idx===-3&&['','flow:click'].includes(e.data)&&(!e.group||source.items.filter(x=>x.group===e.group).length===1)&&e.y>=bottom-.01&&[...(source.meta.objectMap.get(i)?.keys()??[])].every(k=>['GYO_FONT','GYO_KWORD','GYO_GAP','GYO_TYPO'].includes(k))),'이어진 표 뒤에 다른 본문이 있어 전체 흐름 편집이 필요합니다.');assert(source.items.every((e,i)=>e.page!==page||removed.has(i)||e.y+e.h<=first.y+.01),'첫 쪽의 표 이후 연결 흐름을 안전하게 보존할 수 없습니다.');carry.push(...extra.sort((a,b)=>a.e.y-b.e.y||a.i-b.i))}assert(!Object.values(m.masters).some(x=>x.local&&x.id===pg)&&!Object.values(m.footers).some(x=>x.local&&x.id===pg),'이어진 표 쪽의 고유 머리말·꼬리말을 보존해야 합니다.');let a=m.sheets[pg]??m.layout,b=m.sheets[page]??m.layout;assert(['landscape','left','right','top','bottom','gap','gutter','columns'].every(k=>a[k]===b[k])&&!a.regions.length,'이어진 표의 쪽 서식이 다릅니다.');}
 if(id===104)for(let f of fragments.slice(1))for(let i=1;i<=3;i++){let a=f[i],b=fragments[0][i];assert(a&&b&&itemFont(source,a.sourceIndex)===itemFont(source,b.sourceIndex)&&a.columnEnd===b.columnEnd,'이어진 비교표 머리글 속성이 다릅니다.');for(let k of ['GYO_KWORD','GYO_TYPO','GYO_GAP']){let suffix=x=>(itemMeta(source,x.sourceIndex,k)??'').trim().replace(/^\S+\s+\d+\s*/, '');assert(suffix(a)===suffix(b),'이어진 비교표 머리글 서식이 다릅니다.')}}
 let joined=joinMarkedTable(fragments,id),chosen=index;if(!joined.some(e=>e.sourceIndex===chosen)&&id===104){let f=fragments.find(q=>q.some(e=>e.sourceIndex===index)),j=f?.findIndex(e=>e.sourceIndex===index);assert(j>=1&&j<=3,'이어진 표의 편집 대상 셀을 확인할 수 없습니다.');chosen=fragments[0][j].sourceIndex}assert(joined.some(e=>e.sourceIndex===chosen),'편집 대상 표 셀이 없습니다.');if(opts.validateOnly)return true;
 const doc=openGyo(serializeGyo(source)),items=[],map=new Map(),n=last-page;let start=Math.min(...removed),newIndex=-1,anchor=first.y,origin=Math.min(...fragments[0].map(e=>e.x)),carried=new Map(carry.map((x,j)=>[x.i,j]));for(let [i,e] of doc.items.entries()){if(i===start){for(let p of joined){let old=p.sourceIndex,k=items.length;map.set(old,k);if(old===chosen)newIndex=k;let q={...p,page,x:origin,y:anchor,raw:undefined,original:undefined};delete q.sourceIndex;delete q.vertical;delete q.columnEnd;items.push(q)}}if(removed.has(i))continue;map.set(i,items.length);items.push(carried.has(i)?{...e,page,x:origin,y:anchor+.001*(carried.get(i)+1),raw:undefined,original:undefined}:e.page>last?{...e,page:e.page-n}:e)}
 assert(newIndex>=0,'편집할 표 셀을 찾지 못했습니다.');m.other=m.other.flatMap(line=>{let k=line.trimStart().split(/\s+/,1)[0];if(!allowedIndexed.has(k))return[line];let hit=line.match(/^\s*\S+\s+(\d+)/);assert(hit,'표 정보 인덱스 오류');let old=+hit[1];if(!map.has(old))return[];let text=line.replace(/^\s*\S+\s+\d+/,t=>t.replace(/\d+$/,map.get(old)));if(k==='GYO_BLOCK'&&removed.has(old)){let v=text.trim().split(/\s+/);v[3]='0';text=v.join(' ')+'\n'}return[text]});
 if(n){for(let pg=page+1;pg<=last;pg++)delete m.sheets[pg];pageShiftMap(m,last+1,-n);doc.pages-=n;m.pages=doc.pages}doc.items=items;doc.tail=serializeDocumentMeta(doc,m);let normalized=openGyo(serializeGyo(doc));return reflowUnit(normalized,newIndex,opts)
}

export function canEditJoinedLegacy(source,index){try{return joinedLegacyEdit(source,index,{validateOnly:true})===true}catch{return false}}


export function reflowUnit(source,index,{wrap,editText,tableCell,tableDraft,mindDraft,mindMeasure,allowNewPages=true}={}){
  const joined=joinedLegacyEdit(source,index,{wrap,editText,tableCell,tableDraft,mindDraft,mindMeasure,allowNewPages});if(joined)return joined;
 const doc=openGyo(serializeGyo(source)),m=readDocumentMeta(doc);safety(m);assert(typeof wrap==='function','실측 줄배치 필요');let target=doc.items[index];assert(target,'선택 요소 없음');
 const nativeWrap=wrap,cache=new Map();wrap=(e,i,d)=>{let key=JSON.stringify([i,e.text,e.w,e.pt,e.step,e.bold,e.align,e.idx]);if(!cache.has(key)){let rows=nativeWrap(e,i,d);if(cache.size<2048)cache.set(key,rows);return rows}return cache.get(key)};
 let page=target.page,layout=m.sheets[page]??m.layout,ff=frames(layout),D=dim(layout),block=Math.abs(itemBlock(doc,index));
 assert([680,103,104,105,106,107,86].includes(block)&&target.group>0,'지원되는 원본 표·복합 블록을 선택하세요.');
 let selected=doc.items.map((e,i)=>({e,i})).filter(v=>v.e.page===page),groups=new Map();for(let q of selected){if(q.e.group>0){if(!groups.has(q.e.group))groups.set(q.e.group,[]);groups.get(q.e.group).push(q)}}
 let group=groups.get(target.group);assert(group?.length,'원본 블록 없음');let ids=group.map(q=>q.i),bounds=g=>({x:Math.min(...g.map(q=>q.e.x)),y:Math.min(...g.map(q=>q.e.y)),w:Math.max(...g.map(q=>q.e.x+q.e.w))-Math.min(...g.map(q=>q.e.x))});
 const pos=(e)=>{let f=ff.find(q=>e.y<q.b-.0001&&e.x>=q.x-4&&e.x<q.x+q.w+4)??ff.find(q=>e.y<q.b-.0001)??ff.at(-1);return[ff.indexOf(f),e.y,e.x]};
 const compare=(a,b)=>{let x=pos(a),y=pos(b);return x[0]-y[0]||x[1]-y[1]||x[2]-y[2]};
 const start=bounds(group),flow=target.group&&itemBlock(doc,index)>0;
 if(block===86){assert(flow&&Array.isArray(mindDraft)&&typeof mindMeasure==='function','흐름 연결 마인드맵 정보가 필요합니다.');assert(group.every(q=>itemBlock(doc,q.i)===86&&q.e.data.startsWith('mind:1:')),'마인드맵 그룹 구조를 보존할 수 없습니다.');start.y=Math.max(ff[pos(start)[0]].y,start.y-2)}
 let units=[],taken=new Set(),fixed=[];
 if(block===86){for(let q of selected){let k=itemBlock(doc,q.i);if(q.e.group!==target.group&&compare(q.e,start)>=-.0001&&k>0&&!([680,103,104,105,106,107].includes(k)))throw Error('다음 흐름 블록의 순서를 보존할 수 없습니다.');if(q.e.idx===-3&&compare(q.e,start)>=-.0001&&q.e.group&&doc.items.some(e=>e.group===q.e.group&&e.page!==page))throw Error('여러 페이지에 걸친 문단이 있어 자동 재배치를 중단합니다.')}}
 for(let q of selected){if(taken.has(q.i))continue;let e=q.e,k=Math.abs(itemBlock(doc,q.i)),same=e.group===target.group,gs=e.group>0&&groups.has(e.group)?groups.get(e.group):[q],supported=[680,103,104,105,106,107].includes(k)&&e.group>0,body=!e.kind&&!e.type&&e.idx===-3&&gs.length===1;
  if(same||flow&&compare(bounds(gs),start)>=-.0001&&(supported&&itemBlock(doc,q.i)>0||body)){
   for(let x of gs)taken.add(x.i);units.push({id:k,source:gs.map(x=>x.i),group:e.group,parts:gs.map(x=>readCellMeta(doc,x.i,x.e)),box:bounds(gs),isTarget:same,body})
  }else for(let x of gs){taken.add(x.i);fixed.push(x.e)}
 }
 units.sort((a,b)=>compare(a.box,b.box));
 let fragments=[],newPages=0,cell=pos(start)[0],currentPage=page,y=start.y;
 const pFor=pg=>pg===page?layout:{...layout,regions:[]};
 let slotFrames=ff;
 function next(){if(++cell<slotFrames.length){y=slotFrames[cell].y;return true}if(!allowNewPages||layout.regions.length||!flow||page+newPages+1>=2000)return false;currentPage=page+ ++newPages;slotFrames=frames(pFor(currentPage));cell=0;y=slotFrames[0].y;return true}
 const bottom=f=>m.folio&&f.x+f.w>D.w-29?Math.min(f.b,D.h-16.5):f.b;
 function slot(){let f=slotFrames[cell];return {...f,page:currentPage,y:Math.max(f.y,y),b:bottom(f)}}
 function fits(f,h){if(f.y+h>f.b+.001)return false;if(f.page!==page)return true;return !fixed.some(e=>e.x+e.w>f.x+.01&&e.x<f.x+f.w-.01&&e.y+e.h+layout.gap>f.y+.01&&e.y-layout.gap<f.y+h-.01)}
 const measure=(e,w,idx=-1)=>need({...e,w,sourceIndex:idx},wrap,doc);
 const unitGap=u=>u.source.map(i=>explicitNativeGap(doc,i)).find(v=>v!==null)??nativeGapValue(doc,u.source[0],layout);
 for(let u of units){
  if(u.isTarget&&editText!==undefined&&u.id!==680){let i=u.source.indexOf(index);assert(i>=0&&!u.parts[i].kind,'텍스트 셀 선택');u.parts[i].text=String(editText)}
  if(u.id===680){
   let t=u.isTarget&&tableDraft?clone(tableDraft):nativeTable(doc,u.isTarget?index:u.source[0]);assert(t,'GRID680 원본 모델이 불완전합니다.');
   if(u.isTarget&&editText!==undefined){let j=tableCell??t.selected;assert(Number.isInteger(j)&&j>=0&&j<t.cells.length&&t.cells[j].data!=='GRID680/COVER','병합된 셀의 대표 칸을 선택하세요.');t.cells[j].text=String(editText)}
   for(;;){let f=slot(),width=flow?f.w:t.w,x=flow?f.x:t.x,yy=flow?f.y:t.y;
    try{
     let d=buildNativeTable(t,{measure:(e,w)=>measure(e,w),width,limit:f.b-yy,originX:x,originY:yy,group:u.group,block:itemBlock(doc,u.source[0]),page:f.page,layout:pFor(f.page)}),h=Math.max(...d.items.map(e=>e.y+e.h))-yy;
     if(!fits({...f,x,w:width,y:yy},h))throw Error('다른 개체와 겹칩니다.');
     fragments.push({u,items:d.items.map(e=>({...e,page:f.page})),metadata:d.meta.rows.filter(r=>r.k==='GYO_BLOCK'||r.k==='GYO_CELL').map(r=>r.line),page:f.page});y=yy+h+unitGap(u);break
    }catch(err){if(!next())throw Error('표가 현재 쪽/단에 들어가지 않습니다. 원본은 변경하지 않았습니다. '+err.message)}
   }
  }else if(u.id===86){
   assert(u.isTarget&&mindDraft,'연결 마인드맵 구조 정보가 필요합니다.');
   const records=u.source.map(i=>({keys:[...doc.meta.objectMap.get(i)?.keys()??[]],block:itemMeta(doc,i,'GYO_BLOCK').trim().split(/\s+/)}));
   assert(records.every(q=>q.keys.every(k=>['GYO_BLOCK','GYO_FONT'].includes(k))&&q.block.length===6&&q.block[2]==='86'),'마인드맵의 추가 속성을 안전하게 보존할 수 없습니다.');
   const gap=Number(records[0].block[5]),cont=records[0].block[3];assert(records.every(q=>Number(q.block[5])===gap&&q.block[3]===cont),'마인드맵 흐름 속성이 일치하지 않습니다.');
   for(let attempt=0;attempt<10;attempt++){let f=slot(),fitted;
    try{fitted=mindLayout(mindDraft,f.w,f.b-f.y,mindMeasure)}catch(e){assert(next()&&attempt<9,e.message);continue}
    if(!fits(f,fitted.height)){assert(next()&&attempt<9,'다른 개체와 겹칩니다.');continue}
    const items=fitted.parts.map(e=>makeItem({...e,page:f.page,x:e.x+f.x,y:e.y+f.y,group:u.group})),metadata=[];
    for(let [i,e] of fitted.parts.entries()){metadata.push('GYO_BLOCK '+i+' 86 '+cont+' '+f.w+' '+gap+'\n');if(e.face)metadata.push('GYO_FONT '+i+' '+JSON.stringify(e.face)+'\n')}
    fragments.push({u,items,metadata,page:f.page});y=f.y+fitted.height+(gap>=0?gap:layout.gap);break
   }
  }else if(u.body){
   let source=u.parts[0],text=source.text.replaceAll('\r',''),at=0,parts=[],g=source.group||Math.max(...doc.items.map(e=>e.group))+u.source[0]+1;
   do{let f=slot(),box={...source,page:f.page,x:f.x,y:f.y,w:f.w,text:text.slice(at)},rows=wrap(box,source.sourceIndex,doc);assert(rows.join('')===box.text.replaceAll('\n',''),'줄배치 원문 변경');let first=Math.max(2,1.1*box.pt*MM+.25),step=box.pt*box.step*MM,count=Math.min(rows.length,1+Math.floor((f.b-f.y-first)/step));if(count<1){assert(next(),'본문을 더 넣을 공간 없음');continue}
    let begin=at;for(let k=0;k<count;k++){at+=rows[k].length;if(text[at]==='\n')at++}let e={...box,text:text.slice(begin,at),data:parts.length?'flow:continued':source.data,h:first+(count-1)*step,group:g};if(!fits(f,e.h)){at=begin;assert(next(),'본문 충돌');continue}parts.push(e);y=e.y+e.h+unitGap(u);if(at<text.length)assert(next(),'본문이 구획을 넘었습니다.')
   }while(at<text.length);fragments.push({u,items:parts})
  }else{
   assert(u.parts.every(marked),'복합 블록 원본 생성기 규칙 불일치');
   let fit=u.id===103||u.id===104?fitMarkedTable:fitMarkedBox;
   if(u.id===103||u.id===104){let trial=slot(),fitted=fit(u.parts,u.id,flow?trial.w:u.box.w,wrap,doc);
    if(fits(trial,fitted.height)){fragments.push({u,items:fitted.parts.map(e=>({...e,x:e.x+(flow?trial.x:u.box.x),y:e.y+(flow?trial.y:u.box.y),page:trial.page,group:u.group,flowFitWidth:flow?trial.w:u.box.w}))});y=trial.y+fitted.height+unitGap(u);}
    else if(flow){
     // Collect candidate frames without mutating author document. Stop at
     // explicit grid edge (native mixed-grid pages may not auto spill).
     let slots=[],old={cell,currentPage,newPages,y,slotFrames};
     for(let n=0;n<10;n++){slots.push(slot());if(!next())break}
     cell=old.cell;currentPage=old.currentPage;newPages=old.newPages;y=old.y;slotFrames=old.slotFrames;
     let placed=placeLegacyTable(u.parts,u.id,slots,{wrap,doc,group:u.group});assert(placed.every(p=>fits(p.frame,p.height)),'표 행과 고정 개체가 겹칩니다.');
     let last=placed.at(-1);while(currentPage<last.page||Math.abs(slot().x-last.frame.x)>.001||Math.abs(slot().b-last.frame.b)>.001)assert(next(),'표 배치 위치 불일치');
     y=last.frame.y+last.height+unitGap(u);fragments.push({u,items:placed.flatMap(p=>p.parts)})
    }else throw Error('고정 표는 현재 공간에 들어갈 수 없습니다.')
   }else for(;;){let f=slot(),fitted=fit(u.parts,u.id,flow?f.w:u.box.w,wrap,doc);if(fits(f,fitted.height)){fragments.push({u,items:fitted.parts.map(e=>({...e,page:f.page,x:e.x+(flow?f.x:u.box.x),y:e.y+(flow?f.y:u.box.y),group:u.group,flowFitWidth:flow?f.w:u.box.w}))});y=f.y+fitted.height+unitGap(u);break}assert(next(),'복합 블록이 구획에 들어가지 않습니다.')}
  }
 }
 // Preserve every unaffected object, remap only explicitly supported metadata.
 if(newPages){pageShiftMap(m,page+1,newPages);doc.pages+=newPages;m.pages=doc.pages;for(let i=1;i<=newPages;i++)m.sheets[page+i]=structuredClone(pFor(page+i))}
 let replacementByFirst=new Map(fragments.map(f=>[f.u.source[0],f])),remove=new Set(units.flatMap(u=>u.source)),oldMap=new Map(),items=[],generated=[];
 for(let [i,e]of doc.items.entries()){
  let f=replacementByFirst.get(i);if(f){
   let base=items.length;for(let [j,p]of f.items.entries()){items.push({...p,raw:undefined,original:undefined});if(!f.metadata&&p.sourceIndex!==undefined){let a=oldMap.get(p.sourceIndex)??[];a.push(base+j);oldMap.set(p.sourceIndex,a)}}
   if(f.metadata)for(let line of f.metadata){let out=line.replace(/^\s*(\S+)\s+(\d+)/,(_match,k,id)=>k+' '+(base+Number(id)));let v=out.trim().split(/\s+/);if(v[0]==='GYO_BLOCK'){if(f.page>page)v[3]='1';let gap=f.u.source.map(i=>explicitNativeGap(doc,i)).find(n=>n!==null);if(gap!==undefined&&v.length===6)v[5]=String(gap);out=v.join(' ')+'\n'}generated.push(out);}
  }
  if(remove.has(i))continue;oldMap.set(i,[items.length]);items.push(e.page>page?{...e,page:e.page+newPages}:e)
 }
 m.other=m.other.flatMap(line=>{let k=line.trimStart().split(/\s+/,1)[0];if(!allowedIndexed.has(k))return[line];let hit=line.match(/^\s*\S+\s+(\d+)/);assert(hit,'Metadata index');let a=oldMap.get(+hit[1])??[];return a.map(i=>{let out=line.replace(/^\s*\S+\s+\d+/,t=>t.replace(/\d+$/,i));let e=items[i];if(k==='GYO_BLOCK'&&e.sourceIndex!==undefined){let v=out.trim().split(/\s+/);if(v.length===6){v[3]=e.page>page?'1':v[3];v[4]=String(e.flowFitWidth??e.w);out=v.join(' ')+'\n'}}return out})});
 m.other.push(...generated);for(let [i,e]of items.entries()){delete e.sourceIndex;delete e.flowFitWidth;}
 doc.items=items;doc.tail=serializeDocumentMeta(doc,m);return openGyo(serializeGyo(doc))
}

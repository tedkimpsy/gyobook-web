import {itemBlock,openGyo,serializeGyo,tailInfo} from './gyo.mjs';
import {readDocumentMeta,serializeDocumentMeta,frames} from './document-meta.mjs';
const ensure=(x,m)=>{if(!x)throw Error(m)},body=e=>e.kind===0&&!e.type&&e.idx===-3,rule=e=>e.kind===3&&!e.type&&e.idx===-4;
const keys=new Set(['GYO_BLOCK','GYO_GAP','GYO_TEXT','GYO_TEXT2','GYO_FONT','GYO_TYPO','GYO_KWORD','GYO_SIZED','GYO_ROLE','GYO_FILL_COLUMN','GYO_CELL','GYO_BOOKREF','GYO_SPARK_CELL','GYO_GENOGRAM','GYO_COLUMN_END']);
function infoRows(d,i){return d.meta.objectMap.get(i)||new Map()}
function intent(d,i){let a=infoRows(d,i).get('GYO_BLOCK')?.trim().split(/\s+/);if(a?.length===6)return{kind:+a[2],cont:+a[3],fit:+a[4],gap:+a[5]};return{kind:0,cont:0,fit:0,gap:Number(infoRows(d,i).get('GYO_GAP')?.trim().split(/\s+/)[2]??-1)}}
function effective(d,i,p){let v=intent(d,i);ensure(v.gap===-1||Number.isFinite(v.gap)&&v.gap>=0&&v.gap<=30,'원본 블록 간격 정보가 잘못되었습니다.');return v.gap>=0?v.gap:[103,104].includes(v.kind)?Math.max(3,p.gap):p.gap}
export function explicitNativeGap(d,i){let v=intent(d,i);return Number.isFinite(v.gap)&&v.gap>=0&&v.gap<=30?v.gap:null}
export function nativeGapValue(d,i,p){return effective(d,i,p)}
export function nativeFlowFootprints(d,fixed,p){
 let units=[],seen=new Set();
 for(let {e,i} of fixed){if(seen.has(i))continue;let v=intent(d,i),ids=e.group>0?fixed.filter(q=>q.e.page===e.page&&q.e.group===e.group).map(q=>q.i):[i];for(let j of ids)seen.add(j);let b=bounds(d,ids);if(rule(e)&&v.kind===0){b.y-=1.5;b.b+=1.5}units.push({e:{x:b.x,y:b.y,w:b.r-b.x,h:b.b-b.y},i,afterGap:ids.length===1||v.kind>0&&ids.every(j=>intent(d,j).kind===v.kind)?(ids.map(j=>explicitNativeGap(d,j)).find(v=>v!==null)??effective(d,i,p)):Math.max(1.5,...ids.map(j=>effective(d,j,p)))})}return units
}

function bounds(d,ids){let a=ids.map(i=>d.items[i]);return{x:Math.min(...a.map(e=>e.x)),y:Math.min(...a.map(e=>e.y)),r:Math.max(...a.map(e=>e.x+e.w)),b:Math.max(...a.map(e=>e.y+e.h))}}
const fixedFormat=e=>/^(cover:|toc:|worksheet:)/.test(e.data)||[-16010,-16011].includes(e.idx);
export function structuredGapInfo(d,i){
 try{let e=d.items[i],v=intent(d,i);if(!e||body(e)||v.kind<0||!(v.kind>0||rule(e))||d.meta.keyMap.has('GYO_EXAM'))return null;
 if(d.items.some(x=>x.page===e.page&&fixedFormat(x)))return null;
 let ids=e.group>0&&v.kind>0?d.items.map((x,j)=>x.group===e.group&&x.page===e.page?j:-1).filter(j=>j>=0):[i];
 if(ids.some(j=>intent(d,j).kind!==v.kind)||e.group>0&&d.items.some(x=>x.group===e.group&&x.page!==e.page))return null;
 let m=readDocumentMeta(d),p=m.sheets[e.page]||m.layout;return{index:i,ids,page:e.page,kind:v.kind,gap:v.gap,value:effective(d,i,p)};
 }catch{return null}
}
export function setStructuredGap(source,index,gap){
 ensure(gap===-1||Number.isFinite(gap)&&gap>=0&&gap<=30,'간격은 0–30 mm입니다.');
 const target=structuredGapInfo(source,index);ensure(target,'쓰기에 놓인 한 블록을 선택하세요.');
 if(target.gap===gap&&target.ids.every(i=>intent(source,i).gap===gap))return{doc:source,selection:index,changed:false};
 let d=openGyo(serializeGyo(source)),m=readDocumentMeta(d),p=m.sheets[target.page]||m.layout,ff=frames(p),page=target.page,units=[],fixed=[],seen=new Set(),selected=new Set(target.ids),targetUnit=null;
 const continuationLayout={...p,regions:[]};let last=page;
 const allItems=d.items.map((e,i)=>({e,i}));
 // Native generated sheets may be reclaimed after reducing the gap.
 while(last+1<d.pages&&!p.regions.length){let pg=last+1,row=allItems.filter(q=>q.e.page===pg),l=m.sheets[pg]||m.layout;if(!row.length||JSON.stringify(l)!==JSON.stringify(continuationLayout)||m.masters['1:'+pg]||m.footers['1:'+pg]||m.teacher[pg])break;
  if(row.some(q=>!(intent(d,q.i).kind>0||intent(d,q.i).kind===0&&(body(q.e)||rule(q.e)))||fixedFormat(q.e)))break;
  let first=row.slice().sort((a,b)=>a.e.y-b.e.y||a.e.x-b.e.x||a.i-b.i)[0];
  if(!intent(d,first.i).cont&&!/^flow:page(?:$|:list:)/.test(first.e.data))break;
  last=pg;
 }
 const oldPages=last-page,inPage=allItems.filter(q=>q.e.page>=page&&q.e.page<=last);
 const frameOf=b=>{let f=ff.findIndex(x=>b.x>=x.x-.5&&b.x<x.x+x.w+.01&&b.y>=x.y-.5&&b.y<x.b+.01);ensure(f>=0,'블록의 기존 단 배치를 확인하세요.');return f};
 for(let {e,i} of inPage){if(seen.has(i))continue;let v=intent(d,i),flow=v.kind>0||v.kind===0&&(body(e)||rule(e));let ids=e.group>0&&v.kind>0?inPage.filter(q=>q.e.group===e.group&&q.e.page===e.page).map(q=>q.i):[i];
 if(flow){ensure(!ids.some(j=>fixedFormat(d.items[j])||intent(d,j).kind!==v.kind&&v.kind>0),'분할 표 또는 연결된 블록은 별도 배치가 필요합니다.');ensure(!e.group||!d.items.some(q=>q.group===e.group&&q.page!==page),'여러 쪽에 연결된 블록은 개별 간격을 변경할 수 없습니다.');ensure(!ids.some(j=>/flow:continued/.test(d.items[j].data)),'연속 문단이 있는 쪽은 전체 조판이 필요합니다.');let b=bounds(d,ids);if(rule(e)&&v.kind===0){b.y-=1.5;b.b+=1.5}let u={ids,b,frame:frameOf(b),runPage:e.page-page,gap:effective(d,i,p),i};units.push(u);if(ids.some(j=>selected.has(j)))targetUnit=u}
 else{if(e.group>0)ids=inPage.filter(q=>q.e.group===e.group&&q.e.page===e.page).map(q=>q.i);fixed.push(bounds(d,ids))}
 for(let j of ids)seen.add(j)
 }
 ensure(targetUnit,'선택한 블록을 찾을 수 없습니다.');
 units.sort((a,b)=>a.runPage-b.runPage||a.frame-b.frame||a.b.y-b.b.y||a.b.x-b.b.x||a.i-b.i);
 const pos=units.indexOf(targetUnit),newGap=gap>=0?gap:[103,104].includes(target.kind)?Math.max(3,p.gap):p.gap;
 let fidx=targetUnit.frame,y=targetUnit.b.b+newGap,newPages=0,firstOnPage=new Set(),moved=new Map(),oldFrame=ff[fidx];
 const dim=p.landscape?{w:297,h:210}:{w:210,h:297};
 const beyond=f=>Math.min(f.b,m.folio&&f.x+f.w>dim.w-29?dim.h-16.5:Infinity);
 function nextFrame(){if(++fidx<ff.length){y=ff[fidx].y;return}ensure(!p.regions.length,'구획이 나뉜 쪽에서 넘치는 블록은 먼저 쪽 배치를 조정하세요.');ensure(!Object.keys(m.notes).length&&!m.other.some(l=>/^\s*GYO_(?:BOOKREF|QORD|QANSWER|ROLE|COLUMN_END|FILL_COLUMN)\b/.test(l)),'참조·각주 또는 분할 구조를 가진 문서는 새 쪽으로 자동 이동할 수 없습니다.');ensure(m.other.every(l=>!l.trim()||keys.has(l.trim().split(/\s+/,1)[0])),'알 수 없는 문서 속성을 가진 쪽은 자동 이동할 수 없습니다.');ensure(d.pages+newPages<2000,'쪽 수 한도에 도달했습니다.');++newPages;fidx=0;y=ff[0].y}
 for(let u of units.slice(pos+1)){
  while(!newPages&&u.runPage===0&&fidx<u.frame){fidx++;y=ff[fidx].y}
  const srcFrame=ff[u.frame],width=u.b.r-u.b.x,height=u.b.b-u.b.y;
  ensure(height<=Math.max(...ff.map(f=>beyond(f)-f.y))+.01,'블록이 한 단의 높이를 초과합니다.');
  let tries=0;
  while(true){ensure(++tries<=ff.length+newPages+8,'블록 배치가 불가능합니다.');let f=ff[fidx],limit=beyond(f);
   ensure(Math.abs(srcFrame.w-f.w)<.05,'다른 폭의 단으로 블록을 이동하려면 원본 조판이 필요합니다.');
   let x=f.x+(u.b.x-srcFrame.x);ensure(x>=f.x-.01&&x+width<=f.x+f.w+.01,'블록이 단 너비를 초과합니다.');
   const pad=Math.max(1.5,p.gap),stops=newPages?[]:fixed.filter(b=>b.r>=x-.01&&b.x<=x+width+.01).sort((a,b)=>a.y-b.y);
   for(let b of stops)if(y+height>b.y-pad&&y<b.b+pad)y=Math.max(y,b.b+pad);
   if(y+height>limit+.001){nextFrame();continue;}
   let pg=page+newPages,dy=y-u.b.y,dx=x-u.b.x;
   let first=newPages&&!firstOnPage.has(pg);if(first)firstOnPage.add(pg);
   for(let j of u.ids){let e=d.items[j],v=intent(d,j);e.x+=dx;e.y+=dy;e.page=pg;e.raw=undefined;e.original=undefined;moved.set(j,v.kind>0?{page:pg,cont:first?1:0}:pg);
    if(body(e)){if(e.data==='flow:page')e.data='';else if(e.data.startsWith('flow:page:list:'))e.data='flow:list:'+e.data.slice('flow:page:list:'.length);if(first){if(!e.data)e.data='flow:page';else if(e.data.startsWith('flow:list:'))e.data='flow:page:list:'+e.data.slice('flow:list:'.length)}}
   }
   y+=height+u.gap;break
  }
 }
 let delta=newPages-oldPages;
 if(delta){ensure(!Object.keys(m.notes).length&&!m.other.some(l=>/^\s*GYO_(?:BOOKREF|QORD|QANSWER|ROLE|COLUMN_END|FILL_COLUMN)\b/.test(l)),'참조·각주 또는 분할 구조가 있는 문서의 쪽 수는 자동 변경할 수 없습니다.');ensure(m.other.every(l=>!l.trim()||keys.has(l.trim().split(/\s+/,1)[0])),'알 수 없는 문서 속성을 가진 쪽은 자동 변경할 수 없습니다.');for(let [j,e] of d.items.entries())if(e.page>last&&!moved.has(j))e.page+=delta;
   function shift(map){let out={};for(let [k,v]of Object.entries(map)){let n=+k;if(n>page&&n<=last)continue;out[n>last?n+delta:n]=v}return out}
   m.sheets=shift(m.sheets);let cont={...p,regions:[]};for(let j=1;j<=newPages;j++)if(JSON.stringify(cont)!==JSON.stringify(m.layout))m.sheets[page+j]=cont;
   for(let key of ['masters','footers']){let out={};for(let v of Object.values(m[key])){v={...v};if(v.local&&v.id>last)v.id+=delta;out[(v.local?'1:':'0:')+v.id]=v}m[key]=out}
   d.pages+=delta;m.pages=d.pages
 }
 // Original Windows compound metadata stores gap in GYO_BLOCK final field.
 const touched=new Set(target.ids),found=new Set();
 m.other=m.other.flatMap(line=>{let s=line.trim().split(/\s+/),key=s[0],i=+s[1];if(key==='GYO_BLOCK'&&(touched.has(i)||typeof moved.get(i)==='object')){ensure(s.length===6,'블록 의도 정보가 올바르지 않습니다.');if(touched.has(i)){s[5]=String(gap);found.add(i)}if(typeof moved.get(i)==='object')s[3]=String(moved.get(i).cont);return[s.join(' ')+'\n']}if(key==='GYO_GAP'&&touched.has(i)){found.add(i);return gap===-1?[]:[`GYO_GAP ${i} ${gap}\n`]}return[line]});
 for(let i of touched)if(!found.has(i)){ensure(rule(d.items[i])&&target.kind===0,'원본 블록 메타데이터를 찾을 수 없습니다.');if(gap>=0)m.other.push(`GYO_GAP ${i} ${gap}\n`)}
 d.tail=serializeDocumentMeta(d,m);let out=openGyo(serializeGyo(d));return{doc:out,selection:index,changed:true,newPages,moved:moved.size};
}

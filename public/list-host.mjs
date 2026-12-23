import {makeItem,serializeGyo,openGyo,tailInfo,newGroup} from './gyo.mjs';
import {listToken} from './rich-core.mjs';
import {storyId,newStory,storyItems,canFlow} from './flow-body.mjs';
import {readDocumentMeta,frames} from './document-meta.mjs';
import {pageSlots,replaceStory} from './mixed-flow.mjs';
const checkMetricCache=new Map();
/** Actual optical center of a representative Hangul first-line glyph, in mm.
 * alignNativeBaseline draws at baseline = .12em + Latin cap height, both GUI/PDF.
 * Use stable Hangul glyph metrics rather than the paragraph height or actual string.
 */
export function checkOptical(e,text=e.text||'',width=e.w||172){let pt=e.pt||11.5,weight=e.bold?'700':'400',size=pt*96/72,first='가나다라마바사아자차카타파하값첫문장둘째',key=[pt,weight].join('|');
 if(checkMetricCache.has(key))return checkMetricCache.get(key);let side=pt*25.4/72*.94,center=pt*25.4/72*.48;
 if(typeof document!=='undefined'){let c=document.createElement('canvas').getContext('2d');c.font=weight+' '+size+'px Pretendard';let h=c.measureText('H'),line=first,max=10000;if(c.measureText(line).width>max){let a='';for(let x of new Intl.Segmenter('ko',{granularity:'grapheme'}).segment(line)){if(c.measureText(a+x.segment).width>max&&a)break;a+=x.segment}line=a||line}let g=c.measureText(line),factor=300/96,cv=document.createElement('canvas'),high=size*factor;cv.width=Math.min(6000,Math.ceil(g.width*factor+high*2));cv.height=Math.ceil(high*3);let cc=cv.getContext('2d',{willReadFrequently:true});cc.font=weight+' '+high+'px Pretendard';cc.textBaseline='alphabetic';let base=high*1.5;cc.fillText(line,high,base);let pixels=cc.getImageData(0,0,cv.width,cv.height).data,sum=0,ys=0;for(let y=0;y<cv.height;y++)for(let k=(y*cv.width)*4+3;k<((y+1)*cv.width)*4;k+=4){let a=pixels[k];sum+=a;ys+=a*(y+.5)}let opt=sum?(ys/sum-base)/factor:-(g.actualBoundingBoxAscent-g.actualBoundingBoxDescent)/2;let x=(.12*size+h.actualBoundingBoxAscent+opt)*25.4/96;if(Number.isFinite(x)&&x>0)center=x;}
 side=Math.max(1.8,Math.min(6.5,side,center*2+.05));let v={side,dy:center-side/2};if(checkMetricCache.size>512)checkMetricCache.clear();checkMetricCache.set(key,v);return v;
}
const fail=m=>{throw Error(m)},clone=d=>openGyo(serializeGyo(d)),seg=new Intl.Segmenter('ko',{granularity:'grapheme'});
const prefix=t=>/^(?:\u2022|\d{1,6}\.)  /.exec(t)?.[0]??'';
export const prefixLength=e=>prefix(e?.text??'').length;
export const plainList=e=>e?.kind===0&&e.idx===-3&&e.type===0&&e.group===0&&!!prefix(e.text);
const plain=(d,i)=>{let e=d.items[i];return e?.kind===0&&!e.type&&!e.group&&!d.meta.objectMap.has(i)&&!/[\uE001-\uF8FF]/.test(e.text)&&(plainList(e)||!e.data||!!storyId(e))};
function guard(d){if(['GYO_EXAM','GYO_TEACHER_PAGE','GYO_NOTE','GYO_BOOKREF'].some(k=>d.meta.keyMap.has(k)))fail('시험·주석·참조 구조를 보호하기 위해 목록 변환을 중단합니다.');return readDocumentMeta(d)}
function indent(meta,e){let f=frames(meta.sheets[e.page]||meta.layout).find(f=>e.y>=f.y-.01&&e.y<f.b+.01&&e.x>=f.x-.01&&e.x<f.x+f.w-.01);return Math.max(0,Math.min(5,Math.round((e.x-(f?.x??e.x))/6)))}
function unit(e,kind='list',level=0){return {kind,e:{...e,raw:undefined,original:undefined},level,text:e.text}}
function body(e,text,id=newStory()){return unit({...e,idx:0,group:0,data:id,text},'body')}
function token(d){let t=Math.max(0,...d.items.map(listToken))+1;if(t>2e9)fail('목록 번호 한도');return t}
function list(e,text,kind,n,t,level=0){const p=kind==='number'?`${n}.  `:'•  ';return unit({...e,data:kind==='number'?'flow:list:'+t:'',idx:-3,group:0,text:p+text},'list',level)}
function boundsSafe(text,k){return k===0||k===text.length||Array.from(seg.segment(text),x=>x.index).includes(k)}
function pack(doc,old,units,measure,target,caret=0,end=caret){
 let d=clone(doc),meta=guard(d),ids=new Set(old.map(x=>x.i));if(!old.length||[...ids].some(i=>!plain(d,i)))fail('지원하지 않는 개체의 목록 변환');let anchor=old[0].e,fs=frames(meta.sheets[anchor.page]||meta.layout),first=Math.max(0,fs.findIndex(f=>anchor.y>=f.y-.01&&anchor.y<f.b+.01&&anchor.x>=f.x-.01&&anchor.x<f.x+f.w-.01));let current=0,remaining=units[0]?.text??'',result=[],targetOutput=-1,checkRows=[];
 for(let pg=anchor.page;pg<2000&&current<units.length;pg++){
  if(pg>=d.pages&&!meta.sheets[pg]&&meta.sheets[pg-1])meta.sheets[pg]=structuredClone(meta.sheets[pg-1]);
  for(let slot of pageSlots(d,meta,pg,(_,i)=>ids.has(i))){if(pg===anchor.page&&slot.frame<first)continue;let y=pg===anchor.page&&slot.frame===first?Math.max(anchor.y,slot.y):slot.y;
   while(current<units.length&&y<slot.b-.01){let u=units[current],e=u.e,level=u.level??0,x=slot.x+level*6,w=slot.w-level*6;if(w<15)break;let h=measure(remaining,w,e.pt,e.step,e.bold),part=remaining,consumed=remaining.length;
    if(u.kind==='check'){let labelW=w-8.5;if(labelW<12)break;h=Math.max(7,measure(remaining,labelW,e.pt,e.step,e.bold));if(y+h>slot.b+.001)break;let g=u.group,firstIndex=result.length,m=checkOptical(e,remaining,labelW);result.push(makeItem({...e,page:pg,x,y:y+m.dy,w:m.side,h:m.side,kind:1,fg:0x096a60,bg:0xffffff,group:g,idx:0,data:'',text:'',align:0}),makeItem({...e,page:pg,x:x+8.5,y,w:labelW,h,kind:0,bg:-1,group:g,idx:0,data:'',text:remaining}));checkRows.push(firstIndex,firstIndex+1);if(current===target)targetOutput=firstIndex;
    }else{
     if(y+h>slot.b+.001){if(u.kind!=='body')break;let ends=Array.from(seg.segment(remaining),q=>q.index+q.segment.length);let lo=0,hi=ends.length;while(lo<hi){let mid=Math.ceil((lo+hi)/2);if(measure(remaining.slice(0,ends[mid-1]),w,e.pt,e.step,e.bold)<=slot.b-y-.25)lo=mid;else hi=mid-1}if(!lo)break;consumed=ends[lo-1];if(consumed<remaining.length&&!/\s/.test(remaining[consumed])&&!/\s/.test(remaining[consumed-1])){let prev=remaining.slice(0,consumed).search(/\s\S*$/);if(prev>=0&&consumed-prev<25)consumed=prev+1}part=remaining.slice(0,consumed);h=measure(part,w,e.pt,e.step,e.bold)}
     if(!Number.isFinite(h)||h<=0||y+h>slot.b+.001)break;let k=result.length;result.push(makeItem({...e,page:pg,x,y,w,h,text:part}));if(current===target&&targetOutput<0){let off=u.text.length-remaining.length;if(caret<=off+consumed){targetOutput=k;caret=Math.max(0,caret-off);end=Math.max(caret,Math.min(part.length,end-off))}}
    }
    remaining=remaining.slice(consumed);y+=h+1;if(!remaining.length){current++;remaining=units[current]?.text??''}else if(u.kind==='body')break;
   }
   if(current>=units.length)break;
  }
 }
 if(current<units.length||targetOutput<0)fail('현재 단·페이지에 목록을 안전하게 배치할 수 없습니다.');let indexes=replaceStory(d,old,result,meta);for(let k of checkRows)d.tail+='\nGYO_BLOCK '+indexes[k]+' 108 0 100 -1\n';d.meta=tailInfo(d.tail);return {doc:clone(d),index:indexes[targetOutput],caret,end,checkbox:units[target].kind==='check'};
}
function sourceStory(d,i){let e=d.items[i],sid=storyId(e);if(!plain(d,i))fail('서식·참조가 있는 문단은 안전한 목록 변환이 지원되지 않습니다.');if(sid&&!canFlow(d,sid))fail('현재 문서의 연속 본문을 안전하게 변환할 수 없습니다.');let old=sid?storyItems(d,sid):[{i,e}],at=0;for(let x of old){if(x.i===i)break;at+=x.e.text.length}return {old,at,full:old.map(x=>x.e.text).join(''),sid}}
export function convertList(doc,i,kind,measure,{number=1,from=null,to=null,value=null,keepPrefix=false}={}){
 let d=clone(doc),e=d.items[i];if(!e)fail('문단 선택');guard(d);if(plainList(e))fail('이미 목록인 문단입니다.');let src=sourceStory(d,i),full=src.full,at=src.at;if(value!==null)full=full.slice(0,at)+value+full.slice(at+e.text.length);let a=at+(from??0),b=at+(to??(from??e.text.length)),start=a===0?0:full.lastIndexOf('\n',a-1)+1,last=full.indexOf('\n',Math.max(a,b-1));if(last<0)last=full.length;if(!boundsSafe(full,a)||!boundsSafe(full,b))fail('글자 경계');let content=full.slice(start,last);if(!keepPrefix)content=content.replace(/^(?:- |\* |\d{1,6}\. )$/,'');let units=[],base=src.old[0].e;if(start>0)units.push(body(base,full.slice(0,start-1),src.sid??newStory()));let target=units.length,t=kind==='number'?token(d):0;let lines=content.split('\n');if(kind==='checkbox'&&lines.length!==1)fail('체크박스는 문단 하나씩 선택하세요.');for(let [j,line] of lines.entries()){if(kind==='checkbox')units.push({...unit({...e,text:line},'check'),group:newGroup(d)});else units.push(list(e,line,kind,number+j,t))}if(last<full.length)units.push(body(base,full.slice(last+1)));let caret=kind==='checkbox'?0:prefixLength(units[target].e)+Math.min(lines[0].length,Math.max(0,a-start));return pack(d,src.old,units,measure,target,caret);
}
// A plain list run and its immediately following ordinary story are one edit transaction.
function run(d,i){let a=i,b=i;while(a>0&&plainList(d.items[a-1])&&plain(d,a-1))a--;while(b+1<d.items.length&&plainList(d.items[b+1])&&plain(d,b+1))b++;let old=[];for(let j=a;j<=b;j++)old.push({i:j,e:d.items[j]});let units=old.map(q=>unit(q.e,'list',indent(readDocumentMeta(d),q.e)));let id=storyId(d.items[b+1]);if(id&&canFlow(d,id)){let tail=storyItems(d,id);if(tail[0]?.i===b+1){old.push(...tail);units.push(body(tail[0].e,tail.map(x=>x.e.text).join(''),id))}}return{old,units,current:i-a}}
const replacePrefix=(u,p)=>{u.text=p+u.text.slice(prefix(u.text).length);u.e.text=u.text};
function renumber(units,j,t,from,delta){if(!t)return;for(let k=j;k<units.length&&units[k].kind==='list'&&listToken(units[k].e)===t;k++){let n=Number(prefix(units[k].text).match(/^\d+/)?.[0]);if(n!==from++)break;replacePrefix(units[k],`${n+delta}.  `)}}
export function listKey(doc,i,value,a,b,key,shift,measure){if(!plainList(doc.items[i])||!plain(doc,i))return null;let d=clone(doc);guard(d);let r=run(d,i),u=r.units[r.current],head=prefix(value),len=head.length;if(!len)return null;u.text=value;u.e.text=value;let j=r.current,caret=Math.max(a,len),end=Math.max(b,len),t=listToken(u.e),n=Number(head.match(/^\d+/)?.[0]);
 if(key==='Tab'){u.level=Math.max(0,Math.min(5,u.level+(shift?-1:1)))}else if(key==='Enter'){if(shift){u.text=value.slice(0,caret)+'\n'+value.slice(end);u.e.text=u.text;caret++;end=caret}else if(value===head&&a===b&&a===len){r.units[j]=body(u.e,'');caret=end=0}else{u.text=value.slice(0,caret);u.e.text=u.text;let np=n?`${n+1}.  `:head,right=unit({...u.e,text:np+value.slice(end)},'list',u.level);r.units.splice(j+1,0,right);renumber(r.units,j+2,t,n+1,1);j++;caret=end=np.length}}
 else if(key==='Backspace'&&a===b&&a<=len){if(u.level>0){u.level--;caret=end=len}else if(j>0&&r.units[j-1].kind==='list'&&listToken(r.units[j-1].e)===t){let prev=r.units[j-1];caret=end=prev.text.length;prev.text+=value.slice(len);prev.e.text=prev.text;r.units.splice(j,1);renumber(r.units,j,t,n+1,-1);j--}else{r.units[j]=body(u.e,value.slice(len));caret=end=0}}
 else return null;return pack(d,r.old,r.units,measure,j,caret,end)}
/** Change only selected ordinary list item's paragraph metric; re-pack the native list run. */
export function listMetric(doc,i,k,value,measure){if(!['pt','step'].includes(k)||!plainList(doc.items[i])||!plain(doc,i))return null;let d=clone(doc);guard(d);d.items[i][k]=value;let r=run(d,i);return pack(d,r.old,r.units,measure,r.current,prefixLength(d.items[i]));}
export function relayoutList(doc,i,measure){if(!plainList(doc.items[i])||!plain(doc,i))return doc;let r=run(doc,i);return pack(doc,r.old,r.units,measure,r.current,prefixLength(doc.items[i])).doc}
export function makeCheckbox(doc,pos,group){let i=doc.items.length,m=checkOptical(makeItem(pos),'확인할 내용',pos.w-8.5),side=m.side;let d={...doc,items:[...doc.items,makeItem({...pos,y:pos.y+m.dy,kind:1,w:side,h:side,fg:0x096a60,bg:0xffffff,group,idx:0}),makeItem({...pos,x:pos.x+side+3,w:pos.w-side-3,h:Math.max(7,side),text:'확인할 내용',group,idx:0})]};d.tail+='\nGYO_BLOCK '+i+' 108 0 100 -1\nGYO_BLOCK '+(i+1)+' 108 0 100 -1\n';d.meta=tailInfo(d.tail);return{doc:clone(d),index:i}}

/** Native GYO_BLOCK 108: one rectangle and one ordinary label, same group. */
export function checkboxPair(d,i){
 let l=d.items[i],s=d.items[i-1];if(!l||!s||l.kind!==0||l.type||l.idx||!l.group||s.kind!==1||s.group!==l.group||s.page!==l.page||s.w<=0||s.h<=0||d.items.filter(e=>e.group===l.group).length!==2)return null;
 const rows=[i-1,i].map(j=>d.meta.objectMap.get(j));if(rows.some(m=>!m||m.size!==1||Math.abs(Number(m.get('GYO_BLOCK')?.trim().split(/\s+/)[2]))!==108))return null;
 if(l.data||s.data||l.x<=s.x+s.w)return null;
 return {i,label:l,shape:s,shapeIndex:i-1,lines:rows.map(m=>m.get('GYO_BLOCK'))}
}
function checkboxRun(d,i){let p=checkboxPair(d,i);if(!p)return null;let a=i,b=i;while(checkboxPair(d,a-2))a-=2;while(checkboxPair(d,b+2))b+=2;let pairs=[];for(let j=a;j<=b;j+=2)pairs.push(checkboxPair(d,j));let tail=[],sid=storyId(d.items[b+1]);if(sid&&canFlow(d,sid)){let t=storyItems(d,sid);if(t[0]?.i===b+1&&t.every(q=>plain(d,q.i)))tail=t}return{pairs,tail,current:(i-a)/2}}
const reindexBlock=(line,i)=>line.replace(/^(\s*GYO_BLOCK\s+)\d+/,(_,a)=>a+i);
function checkUnits(d,pairs,tail,units,target,caret,measure,adjustGap=false){
 let meta=guard(d),old=[...pairs.flatMap(p=>[{i:p.shapeIndex,e:p.shape},{i:p.i,e:p.label}]),...tail],ids=new Set(old.map(q=>q.i)),anchor=pairs[0].label,firstShape=pairs[0].shape;
 let frames0=frames(meta.sheets[anchor.page]||meta.layout),first=Math.max(0,frames0.findIndex(f=>anchor.y>=f.y-.01&&anchor.y<f.b+.01&&firstShape.x>=f.x-.01&&firstShape.x<f.x+f.w-.01));
 let result=[],targetOutput=-1,at=0,metadata=[],last=tail.at(-1)?.e??pairs.at(-1).label,bodyOffset=0;
 // Do not relocate this checklist beyond a later fixed item in the same frame.
 // Other objects are preserved, not silently moved/reordered.
 let later=d.items.map((e,i)=>({e,i})).filter(({e,i})=>!ids.has(i)&&(e.page>last.page||e.page===last.page&&e.y>=last.y+last.h-.01)&&e.x<last.x+last.w&&e.x+e.w>firstShape.x).sort((a,b)=>a.e.page-b.e.page||a.e.y-b.e.y)[0]?.e;
 for(let pg=anchor.page;pg<2000&&at<units.length;pg++){
  if(pg>=d.pages&&!meta.sheets[pg]&&meta.sheets[pg-1])meta.sheets[pg]=structuredClone(meta.sheets[pg-1]);
  for(let slot of pageSlots(d,meta,pg,(_,i)=>ids.has(i))){
   if(pg===anchor.page&&slot.frame<first)continue;let y=pg===anchor.page&&slot.frame===first?Math.max(anchor.y,slot.y):slot.y;
   while(at<units.length&&y<slot.b-.01){let u=units[at];
    if(u.kind==='body'){
     let e=u.e;if(pg<e.page)break;if(pg===e.page&&!bodyOffset)y=Math.max(y,e.y);let w=slot.w,left=u.text.slice(bodyOffset),h=measure(left.endsWith('\n')?left+'\u200b':left,w,e.pt,e.step,e.bold),cut=left.length;
     if(h>slot.b-y+.001){let ends=Array.from(seg.segment(left),q=>q.index+q.segment.length),lo=0,hi=ends.length;while(lo<hi){let mid=Math.ceil((lo+hi)/2);if(measure(left.slice(0,ends[mid-1]),w,e.pt,e.step,e.bold)<=slot.b-y-.25)lo=mid;else hi=mid-1}if(!lo)break;cut=ends[lo-1];if(cut<left.length&&!/\s/.test(left[cut])&&!/\s/.test(left[cut-1])){let prev=left.slice(0,cut).search(/\s\S*$/);if(prev>=0&&cut-prev<25)cut=prev+1}h=measure(left.slice(0,cut),w,e.pt,e.step,e.bold)}
     if(h>slot.b-y+.001||later&&(pg>later.page||pg===later.page&&y+h>later.y+.001))fail('다음 개체와 순서를 유지하려면 체크박스 아래 공간을 먼저 확보하세요.');
     result.push(makeItem({...e,page:pg,x:slot.x,y,w,h,text:left.slice(0,cut),raw:undefined,original:undefined}));y+=h+1;bodyOffset+=cut;if(bodyOffset>=u.text.length){at++;bodyOffset=0}else break;continue
    }
    let p=u.p,src=frames(meta.sheets[p.label.page]||meta.layout).find(f=>p.shape.x>=f.x-.01&&p.shape.x<f.x+f.w-.01&&p.label.y>=f.y-.01&&p.label.y<f.b+.01),indent=Math.max(0,p.shape.x-(src?.x??p.shape.x)),x=slot.x+indent,gap=p.label.x-p.shape.x-p.shape.w,m=checkOptical(p.label,u.text,p.label.w),side=adjustGap&&at===target?m.side:p.shape.w,w=Math.min(p.label.w+p.shape.w-side,slot.w-indent-side-gap);
    if(w<12)break;let h=Math.max(7,measure(u.text.endsWith('\n')?u.text+'\u200b':u.text,w,p.label.pt,p.label.step,p.label.bold));
    if(!Number.isFinite(h)||h<=0)fail('체크박스 높이를 계산할 수 없습니다.');if(y+h>slot.b+.001)break;
    if(later&&(pg>later.page||pg===later.page&&y+h>later.y+.001))fail('다음 개체와 순서를 유지하려면 체크박스 아래 공간을 먼저 확보하세요.');
    let k=result.length,g=u.group??p.label.group;
    result.push(makeItem({...p.shape,page:pg,x,y:y+m.dy,w:m.side,h:m.side,group:g,align:u.align??p.shape.align,raw:undefined,original:undefined}),makeItem({...p.label,page:pg,x:x+side+gap,y,w,h,group:g,text:u.text,raw:undefined,original:undefined}));
    metadata.push([k,p.lines[0]],[k+1,p.lines[1]]);if(at===target)targetOutput=k+1;at++;y+=h+1;
   }
   if(at>=units.length)break;
  }
 }
 if(at<units.length||targetOutput<0)fail('체크박스 내용을 현재 단·페이지에 안전하게 배치할 수 없습니다.');
 // Replace only the checklist pair metadata; remapping for other native fields
 // is delegated to the existing document flow index remapper.
 let metadataTail='\n';for(let row of d.meta.rows){if(row.k==='GYO_BLOCK'&&ids.has(row.id))continue;metadataTail+=row.line;if(!metadataTail.endsWith('\n'))metadataTail+='\n'}d.tail=metadataTail;d.meta=tailInfo(metadataTail);
 let indexes=replaceStory(d,old,result,meta);for(let [k,line] of metadata)d.tail+='\n'+reindexBlock(line,indexes[k]).trimEnd()+'\n';d.meta=tailInfo(d.tail);d=clone(d);
 return{doc:d,index:indexes[targetOutput],page:d.items[indexes[targetOutput]].page,caret}
}
export function checkboxLabelEdit(doc,i,value,a,b,action,shift,measure,adjustGap=false){
 let d=clone(doc),run=checkboxRun(d,i);if(!run)return null;guard(d);let units=run.pairs.map(p=>({p,text:p.label.text})),j=run.current,u=units[j];u.text=value;
 if(!boundsSafe(value,a)||!boundsSafe(value,b))fail('글자 경계');let caret=a;
 if(action==='Enter'){
  if(shift){u.text=value.slice(0,a)+'\n'+value.slice(b);caret=a+1}
  else{u.text=value.slice(0,a);units.splice(j+1,0,{p:u.p,text:value.slice(b),group:newGroup(d),align:u.p.shape.align&~4});j++;caret=0}
 }else if(action==='Backspace'){
  if(a!==b||a!==0||j===0)return null;let p=units[j-1];caret=p.text.length;p.text+=value;units.splice(j,1);j--;
 }else if(action!=='input')return null;
 if(run.tail.length)units.push({kind:'body',e:run.tail[0].e,text:run.tail.map(q=>q.e.text).join('')});return checkUnits(d,run.pairs,run.tail,units,j,caret,measure,adjustGap)
}

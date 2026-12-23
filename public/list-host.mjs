import {makeItem,serializeGyo,openGyo,tailInfo,newGroup} from './gyo.mjs';
import {listToken} from './rich-core.mjs';
import {storyId,newStory,storyItems,canFlow} from './flow-body.mjs';
import {readDocumentMeta,frames} from './document-meta.mjs';
import {pageSlots,replaceStory} from './mixed-flow.mjs';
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
    if(u.kind==='check'){let labelW=w-8.5;if(labelW<12)break;h=Math.max(7,measure(remaining,labelW,e.pt,e.step,e.bold));if(y+h>slot.b+.001)break;let g=u.group,firstIndex=result.length;result.push(makeItem({...e,page:pg,x,y:y+(h-5.5)/2,w:5.5,h:5.5,kind:1,fg:0x096a60,bg:0xffffff,group:g,idx:0,data:'',text:'',align:0}),makeItem({...e,page:pg,x:x+8.5,y,w:labelW,h,kind:0,bg:-1,group:g,idx:0,data:'',text:remaining}));checkRows.push(firstIndex,firstIndex+1);if(current===target)targetOutput=firstIndex;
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
export function relayoutList(doc,i,measure){if(!plainList(doc.items[i])||!plain(doc,i))return doc;let r=run(doc,i);return pack(doc,r.old,r.units,measure,r.current,prefixLength(doc.items[i])).doc}
export function makeCheckbox(doc,pos,group){let i=doc.items.length,side=5.5;let d={...doc,items:[...doc.items,makeItem({...pos,kind:1,w:side,h:side,fg:0x096a60,bg:0xffffff,group,idx:0}),makeItem({...pos,x:pos.x+side+3,w:pos.w-side-3,h:Math.max(7,side),text:'확인할 내용',group,idx:0})]};d.tail+='\nGYO_BLOCK '+i+' 108 0 100 -1\nGYO_BLOCK '+(i+1)+' 108 0 100 -1\n';d.meta=tailInfo(d.tail);return{doc:clone(d),index:i}}

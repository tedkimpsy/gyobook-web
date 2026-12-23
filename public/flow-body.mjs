import {noteStoryInfo,validateNoteText} from './note-story-editor.mjs';
import {validateStoryLinks,safeLinkCut} from './story-links.mjs';
import {applyAdaptive,nativeBoundary,plainGraphemeSafe} from './korean-wrap.mjs';
import {layout,dimensions,makeItem,itemFont,nativeTypo,itemMeta,itemBlock,selectivePlainModel} from './gyo.mjs';
import {baselineOffset,alignPlainNativeRows} from './text-baseline.mjs';
import {makeNativeRichMeter} from './native-rich-height.mjs';
import {readDocumentMeta} from './document-meta.mjs';
import {pageFrames,pageSlots,canMixedFlow,replaceStory} from './mixed-flow.mjs';
const seg=new Intl.Segmenter('ko',{granularity:'grapheme'}), tag=/^webflow:v1:[0-9a-f-]{36}$/;
export function storyId(e){return e?.kind===0&&tag.test(e.data)?e.data:null}
export function newStory(){return 'webflow:v1:'+crypto.randomUUID()}
export function storyItems(doc,id){return doc.items.map((e,i)=>({e,i})).filter(x=>storyId(x.e)===id)}
export function canFlow(doc,id){return canMixedFlow(doc,id,storyId)}
// Exact text-measurement cache; scoped to the current document/font environment.
// A hit replaces the same DOM measurement, not a guessed line-break decision.
function skinNativeHeight(e,family,text){let c=document.createElement('canvas').getContext('2d');c.font=(e.bold?'700':'400')+' 400px "'+family.replaceAll('"','')+'",Pretendard,sans-serif';let limit=Math.max(1,Math.floor(e.w/(e.pt*25.4/72/400))),n=0;for(let s of text.replace(/\r\n?/g,'\n').split('\n')){do{let cut=s.length;if(c.measureText(s).width>limit){let bs=[0,...Array.from(seg.segment(s),x=>x.index+x.segment.length)],lo=0,hi=bs.length-1;while(lo<hi){let mid=Math.ceil((lo+hi)/2);if(c.measureText(s.slice(0,bs[mid])).width<=limit)lo=mid;else hi=mid-1}cut=nativeBoundary(s,bs[lo]);if(cut<=0)throw Error('본문 너비에 글자를 배치할 수 없습니다.')}n++;s=s.slice(cut)}while(s.length)}return Math.ceil((1.1+Math.max(0,n-1)*e.step)*e.pt*96/72)}
const measureCache=new Map();let measuredChars=0;const MAX_MEASURE_CHARS=1600000,MAX_MEASURE_ENTRIES=1600;
export function clearFlowMetrics(){measureCache.clear();measuredChars=0}
if(typeof document!=='undefined'&&document.fonts){for(let event of ['loading','loadingdone','loadingerror'])document.fonts.addEventListener(event,clearFlowMetrics)}
function metrics(doc,e,index,mode='auto'){let p=null,family=itemFont(doc,index),role=Number(doc.meta.objectMap.get(index)?.get('GYO_ROLE')?.trim().split(/\s+/)[2]||1),skin=(doc.meta.keyMap.get('GYO_SKIN')||[]).some(line=>Number(line.trim().split(/\s+/)[1])===role),ty=nativeTypo(doc,index,e),precision=getComputedStyle(document.getElementById('paper')||document.body).textRendering,styleKey=JSON.stringify([family,e.w,e.pt,e.bold,e.step,mode,skin,ty.weight,ty.tracking,precision]);const create=()=>{p=document.createElement('div');Object.assign(p.style,{position:'fixed',left:'-10000px',top:0,visibility:'hidden',width:e.w*96/25.4+'px',fontFamily:'"'+family+'",Pretendard,"Pretendard Variable","Malgun Gothic","GyoColorEmoji","Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif',fontSize:e.pt*96/72+'px',fontWeight:ty.weight,letterSpacing:ty.tracking,textRendering:precision,lineHeight:String(e.step),whiteSpace:'pre-wrap',tabSize:'48px',wordBreak:'keep-all',overflowWrap:'anywhere',lineBreak:'strict',padding:0,border:0,boxSizing:'border-box'});document.body.append(p)};return {height:(t,adapt=false,limit=Infinity)=>{let key=t.length<=32000&&document.fonts?.status!=='loading'?styleKey+(adapt?'A':'R')+t:null;if(key!==null&&measureCache.has(key)){let v=measureCache.get(key);measureCache.delete(key);measureCache.set(key,v);return v}if(!p)create();p.style.wordBreak='keep-all';p.textContent=t.endsWith('\n')?t+'\u200b':t||'\u200b';if(adapt)applyAdaptive(p,p.textContent,e.w,mode);let v=Math.max(p.scrollHeight,p.getBoundingClientRect().height)+Math.max(0,baselineOffset(p));if(v>limit)return v;v=Math.max(v,makeNativeRichMeter(t,[],e,family,!!doc.meta.objectMap.get(index)?.get('GYO_KWORD'),{integerAdvances:'upper',weight:ty.weight,tracking:ty.tracking}).height(0,t.length,e.w)*96/25.4);if(key!==null){measureCache.set(key,v);measuredChars+=key.length;while(measureCache.size>MAX_MEASURE_ENTRIES||measuredChars>MAX_MEASURE_CHARS){let k=measureCache.keys().next().value;measuredChars-=k.length;measureCache.delete(k)}}return v},close:()=>p?.remove()}}

// Placement uses a conservative native upper meter. Portable output preflight instead
// may accept the exact same canonical plain SVG projection that the portable exporter
// actually paints, only when all source characters and physical ink fit are proven.
// Never reinterpret a fallback, protected, explicit-font or unsupported object this way.
function portablePlainFlowFits(doc,e,i,mode){
 if(!storyId(e)||e.kind!==0||e.type||e.group||Math.abs(itemBlock(doc,i))!==0||itemFont(doc,i)!=='Pretendard'||itemMeta(doc,i,'GYO_FONT')||!plainGraphemeSafe(e.text)||e.text.split(/\r?\n/).some(t=>/^https?:\/\//i.test(t.trim())))return false;
 const ty=nativeTypo(doc,i,e),p=document.createElement('div');Object.assign(p.style,{position:'fixed',left:'-10000px',top:'0',visibility:'hidden',width:e.w*96/25.4+'px',height:e.h*96/25.4+'px',fontFamily:'Pretendard,"Pretendard Variable","Malgun Gothic","GyoColorEmoji","Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif',fontSize:e.pt*96/72+'px',fontWeight:ty.weight,letterSpacing:ty.tracking,lineHeight:String(e.step),textAlign:['left','center','right'][e.align]||'left',textRendering:'geometricPrecision',whiteSpace:'pre-wrap',tabSize:'48px',wordBreak:'keep-all',overflowWrap:'anywhere',lineBreak:'strict',padding:0,border:0,boxSizing:'border-box'});
 p.textContent=e.text;p.dataset.canonicalPlain=JSON.stringify({screen:false,x:e.x,y:e.y,w:e.w,h:e.h,pt:e.pt,step:e.step,outputShift:0,selective:selectivePlainModel(doc,i),explicitFont:null});document.body.append(p);
 try{applyAdaptive(p,e.text,e.w,mode);return alignPlainNativeRows(p)&&p.dataset.nativePlainRows!==undefined&&p.textContent===e.text}catch{return false}finally{p.remove()}
}
export function flowOverflow(doc,mode='auto',portable=false){let result=[];for(let [i,e]of doc.items.entries()){let id=storyId(e);if(!id||!e.text||doc.meta.objectMap.get(i)?.has('GYO_TEXT')||doc.meta.objectMap.get(i)?.has('GYO_TEXT2'))continue;let m=metrics(doc,e,i,mode);try{let actual=m.height(e.text,true)*25.4/96;if(actual>e.h+.1&&!(portable&&portablePlainFlowFits(doc,e,i,mode)))result.push({i,id,page:e.page,actual,stored:e.h})}finally{m.close()}}return result}
function split(text,maxHeight,measure){
 if(measure(text)<=maxHeight)return text.length;
 const boundaries=graphemeEnds(text);let lo=0,hi=boundaries.length-1;while(lo<hi){let m=Math.ceil((lo+hi)/2);if(measure(text.slice(0,boundaries[m]))<=maxHeight)lo=m;else hi=m-1}
 let end=boundaries[lo];if(!end)throw Error('본문 영역에 한 줄을 배치할 수 없습니다.');
 // When the next grapheme is within the same word, use last real separator on that line if possible.
 if(end<text.length&&!/\s/u.test(text[end])&&!/\s/u.test(text[end-1])){let prefix=text.slice(0,end),last=Math.max(prefix.lastIndexOf(' '),prefix.lastIndexOf('\n'),prefix.lastIndexOf('\t'));if(last>=0&&end-last<40&&last+1>0&&measure(prefix.slice(0,last+1))>=measure(prefix)-1)end=last+1}
 return end
}
// Compute all grapheme ends once per logical edit. Use the previous slot's
// measured capacity solely as a search hint; each accepted boundary is still
// measured using identical DOM/font metrics. No approximation survives commit.
function graphemeEnds(text){return plainGraphemeSafe(text)?Array.from({length:text.length+1},(_,i)=>i):[0,...Array.from(seg.segment(text),q=>q.index+q.segment.length)]}
function upperBound(a,x){let l=0,h=a.length;while(l<h){let m=(l+h)>>>1;if(a[m]<=x)l=m+1;else h=m}return l}
function splitAt(text,offset,ends,maxHeight,measure,hint){let start=upperBound(ends,offset)-1;if(ends[start]!==offset)throw Error('글자 경계를 보존할 수 없습니다.');let count=ends.length-1-start;if(!count)return 0;let guess=Math.max(1,Math.min(count,upperBound(ends,offset+Math.max(1,hint||1024))-1-start)),lo=0,hi=count,step=Math.max(1,Math.floor(guess/8));const fits=i=>i===0||measure(text.slice(offset,ends[start+i]))<=maxHeight;
 if(fits(guess)){lo=guess;if(lo===count)return text.length-offset;hi=Math.min(count,lo+step);while(fits(hi)){lo=hi;if(lo===count)return text.length-offset;step*=2;hi=Math.min(count,lo+step)}}else{hi=guess;lo=Math.max(0,hi-step);while(!fits(lo)){hi=lo;step*=2;lo=Math.max(0,hi-step)}}
 while(lo+1<hi){let mid=(lo+hi)>>>1;if(fits(mid))lo=mid;else hi=mid}let end=ends[start+lo]-offset;if(!end)throw Error('본문 영역에 한 줄을 배치할 수 없습니다.');let left=text.slice(offset);if(end<left.length&&!/\s/u.test(left[end])&&!/\s/u.test(left[end-1])){let prefix=left.slice(0,end),last=Math.max(prefix.lastIndexOf(' '),prefix.lastIndexOf('\n'),prefix.lastIndexOf('\t')),candidate=offset+last+1;if(last>=0&&end-last<40&&last+1>0&&ends[upperBound(ends,candidate)-1]===candidate&&measure(prefix.slice(0,last+1))>=measure(prefix)-1)end=last+1}return end
}
export function reflowStory(doc,id,text,caret,affinity="forward",mode='auto'){
 if(!canFlow(doc,id))throw Error('현재 문서의 본문을 안전하게 자동 배치할 수 없습니다.');
 if(doc.meta.keyMap.has('GYO_NOTE'))mode='keep';
 let old=storyItems(doc,id),noteInfo=noteStoryInfo(doc,old),links=validateStoryLinks(doc,old,text),base=old[0].e,first=old[0].i,newItems=[],left=text,offset=0,target=null,boundaries=text.length>=10000&&!links.size&&!noteInfo?graphemeEnds(text):null,meta=readDocumentMeta(doc),ex=e=>storyId(e)===id;
 if(doc.meta.keyMap.has('GYO_NOTE'))validateNoteText(noteInfo,text);
 // Determine the original starting frame; preserve explicit start y, but move down past any fixed obstacle.
 let f=pageFrames(meta,base.page),dist=q=>Math.hypot(Math.max(q.x-base.x,0,base.x-q.x-q.w),Math.max(q.y-base.y,0,base.y-q.b));let startFrame=f.reduce((j,q,i)=>dist(q)<dist(f[j])?i:j,0);
 let stop=false;
 for(let pg=base.page;pg<2000&&!stop;pg++){
  if(pg>=doc.pages&&!meta.sheets[pg]&&meta.sheets[pg-1])meta.sheets[pg]=structuredClone(meta.sheets[pg-1]);
  let slots=pageSlots(doc,meta,pg,ex);for(let slot of slots){
   if(pg===base.page&&slot.frame<startFrame)continue;
   let y=pg===base.page&&slot.frame===startFrame?Math.max(base.y,slot.y):slot.y;
   if(slot.b-y<base.pt*25.4/72*base.step+1)continue;
   let e=makeItem({...base,page:pg,x:slot.x,y,w:slot.w,raw:undefined,original:undefined});let m=metrics(doc,e,first,mode),remaining=slot.b-y,cut,part,h;
   try{let measure=(t,adapt=false)=>m.height(noteInfo?noteInfo.project(t):t,adapt,remaining*96/25.4-.5*96/25.4);let bound=Math.floor(remaining*96/25.4)-2;cut=boundaries?splitAt(text,offset,boundaries,bound,measure,old[newItems.length]?.e.text.length):split(left,bound,measure);if(noteInfo?.feet.some(c=>left.slice(0,cut).includes(c))){remaining-=18;bound=Math.floor(remaining*96/25.4)-2;if(bound<20)continue;cut=split(left,bound,measure)}if(cut<left.length&&left[cut]==='\n')cut++;cut=safeLinkCut(left,cut,links);if(!cut&&left.length)continue;part=left.slice(0,cut);let needed=t=>Math.max(base.pt*25.4/72*base.step+1,measure(t,true)*25.4/96+.5);h=needed(part);if(h>remaining+.001){let bound=Math.floor(remaining*96/25.4)-2;cut=split(left,bound,t=>measure(t,true));if(cut<left.length&&left[cut]==='\n'&&needed(left.slice(0,cut+1))<=remaining+.001)cut++;cut=safeLinkCut(left,cut,links);if(!cut&&left.length)continue;part=left.slice(0,cut);h=needed(part);if(h>remaining+.001)throw Error('최종 출력의 문단 높이가 배치 공간을 넘습니다.')}}catch(err){if(left.length&&err.message.includes('폭'))continue;throw err}finally{m.close()}
   e.text=part;e.h=h;newItems.push(e);
   if(target===null&&(caret<offset+cut||caret===offset+cut&&(cut===left.length||affinity==="backward")))target={slot:newItems.length-1,position:Math.max(0,caret-offset),page:pg};
   offset+=cut;left=left.slice(cut);if(!left){stop=true;break}
  }
 }
 if(!stop||!newItems.length)throw Error('안전한 본문 배치 공간이 없습니다.');
 let indexes=replaceStory(doc,old,newItems,meta);target??={slot:newItems.length-1,page:newItems.at(-1).page,position:newItems.at(-1).text.length};return{index:indexes[target.slot],page:target.page,position:target.position}
}
export function logicalEdit(doc,i,value,caret,deletePrevious=false,mode='auto'){
 let id=storyId(doc.items[i]),a=storyItems(doc,id),full='',before=0;
 for(let {e,i:j} of a){if(j===i){before=full.length;full+=value}else full+=e.text}
 let pos=before+caret;
 if(deletePrevious&&pos>0){let previous=Array.from(seg.segment(full.slice(0,pos))).at(-1);full=full.slice(0,previous.index)+full.slice(pos);pos=previous.index}
 return reflowStory(doc,id,full,pos,deletePrevious?"backward":"forward",mode)
}

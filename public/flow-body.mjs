import {noteStoryInfo,validateNoteText} from './note-story-editor.mjs';
import {validateStoryLinks,safeLinkCut} from './story-links.mjs';
import {applyAdaptive,nativeBoundary,plainGraphemeSafe} from './korean-wrap.mjs';
import {layout,dimensions,makeItem,itemFont,nativeTypo,itemMeta,itemBlock,selectivePlainModel,tailInfo,appendItem,newGroup,remapIndexedRecord,Scanner} from './gyo.mjs';
import {baselineOffset,alignPlainNativeRows} from './text-baseline.mjs';
import {makeNativeRichMeter} from './native-rich-height.mjs';
import {footnoteReservation} from './notes.mjs';
import {rawRows} from './raw-rows.mjs';
import {readDocumentMeta} from './document-meta.mjs';
import {pageFrames,pageSlots,canMixedFlow,canReferenceInAnchoredFrame,replaceStory,persistedBodyGap} from './mixed-flow.mjs';
const seg=new Intl.Segmenter('ko',{granularity:'grapheme'}), tag=/^webflow:v1:[0-9a-f-]{36}$/;
export function storyId(e){return e?.kind===0&&tag.test(e.data)?e.data:null}
export function newStory(){return 'webflow:v1:'+crypto.randomUUID()}
export function storyItems(doc,id){return doc.items.map((e,i)=>({e,i})).filter(x=>storyId(x.e)===id)}
export function canFlow(doc,id){return canMixedFlow(doc,id,storyId)}
export function canPlaceReferenceWithoutReflow(doc,id){return canReferenceInAnchoredFrame(doc,id,storyId)}
// Exact text-measurement cache; scoped to the current document/font environment.
// A hit replaces the same DOM measurement, not a guessed line-break decision.
function skinNativeHeight(e,family,text){let c=document.createElement('canvas').getContext('2d');c.font=(e.bold?'700':'400')+' 400px "'+family.replaceAll('"','')+'",Pretendard,sans-serif';let limit=Math.max(1,Math.floor(e.w/(e.pt*25.4/72/400))),n=0;for(let s of text.replace(/\r\n?/g,'\n').split('\n')){do{let cut=s.length;if(c.measureText(s).width>limit){let bs=[0,...Array.from(seg.segment(s),x=>x.index+x.segment.length)],lo=0,hi=bs.length-1;while(lo<hi){let mid=Math.ceil((lo+hi)/2);if(c.measureText(s.slice(0,bs[mid])).width<=limit)lo=mid;else hi=mid-1}cut=nativeBoundary(s,bs[lo]);if(cut<=0)throw Error('본문 너비에 글자를 배치할 수 없습니다.')}n++;s=s.slice(cut)}while(s.length)}return Math.ceil((1.1+Math.max(0,n-1)*e.step)*e.pt*96/72)}
const measureCache=new Map();let measuredChars=0;const MAX_MEASURE_CHARS=1600000,MAX_MEASURE_ENTRIES=1600;
let flowFontEpoch=0;export function clearFlowMetrics(){measureCache.clear();measuredChars=0;flowFontEpoch++}
if(typeof document!=='undefined'&&document.fonts){for(let event of ['loading','loadingdone','loadingerror'])document.fonts.addEventListener(event,clearFlowMetrics)}
function metrics(doc,e,index,mode='auto'){let p=null,alternate=null,family=itemFont(doc,index),role=Number(doc.meta.objectMap.get(index)?.get('GYO_ROLE')?.trim().split(/\s+/)[2]||1),skin=(doc.meta.keyMap.get('GYO_SKIN')||[]).some(line=>Number(line.trim().split(/\s+/)[1])===role),ty=nativeTypo(doc,index,e),precision=getComputedStyle(document.getElementById('paper')||document.body).textRendering,styleKey=JSON.stringify([family,e.w,e.pt,e.bold,e.step,mode,skin,ty.weight,ty.tracking,precision]);const create=()=>{p=document.createElement('div');p.dataset.flowMetricProbe='1';Object.assign(p.style,{position:'fixed',left:'-10000px',top:0,visibility:'hidden',contain:'layout style paint',width:e.w*96/25.4+'px',fontFamily:'"'+family+'",Pretendard,"Pretendard Variable","Malgun Gothic","GyoColorEmoji","Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif',fontSize:e.pt*96/72+'px',fontWeight:ty.weight,letterSpacing:ty.tracking,textRendering:precision,lineHeight:String(e.step),whiteSpace:'pre-wrap',tabSize:'48px',wordBreak:'keep-all',overflowWrap:'anywhere',lineBreak:'strict',padding:0,border:0,boxSizing:'border-box'});document.body.append(p)};const prefetched=new Map(),keyFor=(t,adapt)=>t.length<=32000&&document.fonts?.status!=='loading'?styleKey+(adapt?'A':'R')+t:null,nativeCache=new Map(),hardBreakRows=new Map(),meterFor=t=>makeNativeRichMeter(t,[],e,family,!!doc.meta.objectMap.get(index)?.get('GYO_KWORD'),{integerAdvances:'upper',weight:ty.weight,tracking:ty.tracking}),nativeHeight=(t,v)=>{let h=nativeCache.get(t);if(h===undefined){
 // Only completely terminated LF paragraphs, verified by the native meter's
 // own row endpoints. An insertion after LF cannot change any of those rows.
 // Lookup includes the exact whole prefix and this slot's immutable settings.
 let lf=t.length<=8192&&plainGraphemeSafe(t)?t.lastIndexOf('\n'):-1,n=0,start=0;
 if(lf>=0){for(let j=lf;j>=0;){let hit=hardBreakRows.get(t.slice(0,j+1));if(hit!==undefined){start=j+1;n=hit;break}if(j===0)break;j=t.lastIndexOf('\n',j-1)}
  const rest=t.slice(start);if(rest){const cuts=meterFor(rest).rows(0,e.w);for(const end of cuts){n++;if(rest[end-1]==='\n'&&hardBreakRows.size<256)hardBreakRows.set(t.slice(0,start+end),n)}}
  h=(1.1+Math.max(0,n-1)*e.step)*e.pt*25.4/72*96/25.4
 }else h=meterFor(t).height(0,t.length,e.w)*96/25.4;
 if(t.length<=32000&&nativeCache.size<256)nativeCache.set(t,h)}return Math.max(v,h)},put=(key,v)=>{if(key!==null&&!measureCache.has(key)){measureCache.set(key,v);measuredChars+=key.length;while(measureCache.size>MAX_MEASURE_ENTRIES||measuredChars>MAX_MEASURE_CHARS){let k=measureCache.keys().next().value;measuredChars-=k.length;measureCache.delete(k)}}};
 return {nativeOnly:t=>nativeHeight(t,0),prefetchRaw:(texts,limit)=>{let work=[];for(let t of new Set(texts)){let key=keyFor(t,false);if(key===null||measureCache.has(key)||prefetched.has(t))continue;if(!p)create();let n=p.cloneNode(false);n.style.wordBreak='keep-all';n.textContent=t.endsWith('\n')?t+'\u200b':t||'\u200b';work.push({t,key,n})}if(!work.length)return;let fragment=document.createDocumentFragment();for(let q of work)fragment.append(q.n);document.body.append(fragment);try{for(let q of work){let v=Math.max(q.n.scrollHeight,q.n.getBoundingClientRect().height)+Math.max(0,baselineOffset(q.n));prefetched.set(q.t,{v,limit,key:q.key,complete:v>limit})}}finally{for(let q of work)q.n.remove()}},height:(t,adapt=false,limit=Infinity,decisionBound=null)=>{let cached=!adapt&&prefetched.get(t);if(cached&&cached.limit===limit){if(!cached.complete){cached.v=nativeHeight(t,cached.v);cached.complete=true;put(cached.key,cached.v)}return cached.v}let key=t.length<=32000&&document.fonts?.status!=='loading'?styleKey+(adapt?'A':'R')+t:null;if(key!==null&&measureCache.has(key)){let v=measureCache.get(key);measureCache.delete(key);measureCache.set(key,v);return v}if(!p)create();p.style.wordBreak='keep-all';p.textContent=t.endsWith('\n')?t+'\u200b':t||'\u200b';// The policy chooses exactly one of two CSS word-break values. If both real DOM
// boxes agree in height, the expensive per-row scoring cannot change this
// measurement. If both overflow, the caller rejects either one. Never cache
// such an early rejection as an exact measurement or use it for final layout.
let v;
if(adapt&&mode!=='keep'&&t.length>=15&&t.length<=8192&&/[\uac00-\ud7a3]/u.test(t)){
 if(!alternate){alternate=p.cloneNode(false);alternate.style.wordBreak='normal';document.body.append(alternate)}
 alternate.textContent=p.textContent;
 const base=Math.max(0,baselineOffset(p)),k=Math.max(p.scrollHeight,p.getBoundingClientRect().height)+base,n=Math.max(alternate.scrollHeight,alternate.getBoundingClientRect().height)+base;
 if(decisionBound!==null&&Math.min(k,n)>decisionBound)return decisionBound+1;
 if(decisionBound!==null&&Math.max(k,n)<=decisionBound){const upper=nativeHeight(t,Math.max(k,n));return upper<=decisionBound?decisionBound:decisionBound+1}
 if(k===n)v=k;
 // When the native line-height floor dominates both CSS policies, their
 // choice cannot affect the actual measured height. Keep native-font,
 // text, width and spacing measurements exact; reject no candidates here.
 else if(Math.max(k,n)<=limit&&nativeHeight(t,0)>=Math.max(k,n))v=nativeHeight(t,0);
 else {applyAdaptive(p,p.textContent,e.w,mode);v=p.style.wordBreak==='normal'?n:k}
}else v=Math.max(p.scrollHeight,p.getBoundingClientRect().height)+Math.max(0,baselineOffset(p));if(v>limit)return v;v=nativeHeight(t,v);put(key,v);return v},close:()=>{p?.remove();alternate?.remove()}}}

// Placement uses a conservative native upper meter. Portable output preflight instead
// may accept the exact same canonical plain SVG projection that the portable exporter
// actually paints, only when all source characters and physical ink fit are proven.
// Never reinterpret a fallback, protected, explicit-font or unsupported object this way.
export function measureFlowBlock(doc,i,width,mode='auto'){let e={...doc.items[i],w:width},m=metrics(doc,e,i,mode);try{return Math.max(e.pt*25.4/72*e.step+1,m.height(e.text,true)*25.4/96+.5)}finally{m.close()}}
function portablePlainFlowFits(doc,e,i,mode){
 if(!storyId(e)||e.kind!==0||e.type||e.group||Math.abs(itemBlock(doc,i))!==0||itemFont(doc,i)!=='Pretendard'||itemMeta(doc,i,'GYO_FONT')||!plainGraphemeSafe(e.text)||e.text.split(/\r?\n/).some(t=>/^https?:\/\//i.test(t.trim())))return false;
 const ty=nativeTypo(doc,i,e),p=document.createElement('div');Object.assign(p.style,{position:'fixed',left:'-10000px',top:'0',visibility:'hidden',width:e.w*96/25.4+'px',height:e.h*96/25.4+'px',fontFamily:'Pretendard,"Pretendard Variable","Malgun Gothic","GyoColorEmoji","Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif',fontSize:e.pt*96/72+'px',fontWeight:ty.weight,letterSpacing:ty.tracking,lineHeight:String(e.step),textAlign:['left','center','right'][e.align]||'left',textRendering:'geometricPrecision',whiteSpace:'pre-wrap',tabSize:'48px',wordBreak:'keep-all',overflowWrap:'anywhere',lineBreak:'strict',padding:0,border:0,boxSizing:'border-box'});
 p.textContent=e.text;p.dataset.canonicalPlain=JSON.stringify({screen:false,x:e.x,y:e.y,w:e.w,h:e.h,pt:e.pt,step:e.step,outputShift:0,selective:selectivePlainModel(doc,i),explicitFont:null});document.body.append(p);
 try{applyAdaptive(p,e.text,e.w,mode);return alignPlainNativeRows(p)&&p.dataset.nativePlainRows!==undefined&&p.textContent===e.text}catch{return false}finally{p.remove()}
}
export function flowOverflow(doc,mode='auto',portable=false){let result=[];for(let [i,e]of doc.items.entries()){let id=storyId(e);if(!id||!e.text||doc.meta.objectMap.get(i)?.has('GYO_TEXT')||doc.meta.objectMap.get(i)?.has('GYO_TEXT2'))continue;let m=metrics(doc,e,i,mode);try{let actual=m.height(e.text,true)*25.4/96;if(actual>e.h+.1&&!(portable&&portablePlainFlowFits(doc,e,i,mode)))result.push({i,id,page:e.page,actual,stored:e.h})}finally{m.close()}}return result}
function split(text,maxHeight,measure){
 if((measure.decision||measure)(text)<=maxHeight)return text.length;
 const boundaries=plainGraphemeSafe(text)?null:graphemeEnds(text);let lo=0,hi=boundaries?boundaries.length-1:text.length;while(lo<hi){let m=Math.ceil((lo+hi)/2);if((measure.decision||measure)(text.slice(0,boundaries?boundaries[m]:m))<=maxHeight)lo=m;else hi=m-1}
 let end=boundaries?boundaries[lo]:lo;if(!end)throw Error('본문 영역에 한 줄을 배치할 수 없습니다.');
 // When the next grapheme is within the same word, use last real separator on that line if possible.
 if(end<text.length&&!/\s/u.test(text[end])&&!/\s/u.test(text[end-1])){let prefix=text.slice(0,end),last=Math.max(prefix.lastIndexOf(' '),prefix.lastIndexOf('\n'),prefix.lastIndexOf('\t'));if(last>=0&&end-last<40&&last+1>0&&measure(prefix.slice(0,last+1))>=measure(prefix)-1)end=last+1}
 return end
}
// Compute all grapheme ends once per logical edit. Use the previous slot's
// measured capacity solely as a search hint; each accepted boundary is still
// measured using identical DOM/font metrics. No approximation survives commit.
function graphemeEnds(text){return plainGraphemeSafe(text)?Array.from({length:text.length+1},(_,i)=>i):[0,...Array.from(seg.segment(text),q=>q.index+q.segment.length)]}
function upperBound(a,x){let l=0,h=a.length;while(l<h){let m=(l+h)>>>1;if(a[m]<=x)l=m+1;else h=m}return l}
function splitAt(text,offset,ends,maxHeight,measure,hint){let start=upperBound(ends,offset)-1;if(ends[start]!==offset)throw Error('글자 경계를 보존할 수 없습니다.');let count=ends.length-1-start;if(!count)return 0;let guess=Math.max(1,Math.min(count,upperBound(ends,offset+Math.max(1,hint||1024))-1-start)),lo=0,hi=count,step=1;const fits=i=>i===0||measure(text.slice(offset,ends[start+i]))<=maxHeight;if(measure.prefetch){let texts=[];for(let k of [-31,-15,-7,-3,-2,-1,0,1,2,3,7,15,31]){let i=Math.max(1,Math.min(count,guess+k));texts.push(text.slice(offset,ends[start+i]))}measure.prefetch(texts)}
 if(fits(guess)){lo=guess;if(lo===count)return text.length-offset;hi=Math.min(count,lo+step);while(fits(hi)){lo=hi;if(lo===count)return text.length-offset;step*=2;hi=Math.min(count,lo+step)}}else{hi=guess;lo=Math.max(0,hi-step);while(!fits(lo)){hi=lo;step*=2;lo=Math.max(0,hi-step)}}
 while(lo+1<hi){let mid=(lo+hi)>>>1;if(fits(mid))lo=mid;else hi=mid}let end=ends[start+lo]-offset;if(!end)throw Error('본문 영역에 한 줄을 배치할 수 없습니다.');let left=text.slice(offset);if(end<left.length&&!/\s/u.test(left[end])&&!/\s/u.test(left[end-1])){let prefix=left.slice(0,end),last=Math.max(prefix.lastIndexOf(' '),prefix.lastIndexOf('\n'),prefix.lastIndexOf('\t')),candidate=offset+last+1;if(last>=0&&end-last<40&&last+1>0&&ends[upperBound(ends,candidate)-1]===candidate&&measure(prefix.slice(0,last+1))>=measure(prefix)-1)end=last+1}return end
}
function* splitSteps(text,maxHeight,measure){
 let h=(measure.decision||measure)(text);yield {phase:'fit'};if(h<=maxHeight)return text.length;
 const boundaries=plainGraphemeSafe(text)?null:graphemeEnds(text);let lo=0,hi=boundaries?boundaries.length-1:text.length;while(lo<hi){let m=Math.ceil((lo+hi)/2),v=(measure.decision||measure)(text.slice(0,boundaries?boundaries[m]:m));yield {phase:'fit'};if(v<=maxHeight)lo=m;else hi=m-1}
 let end=boundaries?boundaries[lo]:lo;if(!end)throw Error('본문 한 글자도 배치할 수 없습니다.');
 if(end<text.length&&!/\s/u.test(text[end])&&!/\s/u.test(text[end-1])){let prefix=text.slice(0,end),last=Math.max(prefix.lastIndexOf(' '),prefix.lastIndexOf('\n'),prefix.lastIndexOf('\t'));if(last>=0&&end-last<40&&last+1>0){let a=measure(prefix.slice(0,last+1));yield {phase:'fit'};let b=measure(prefix);yield {phase:'fit'};if(a>=b-1)end=last+1}}
 return end
}
function* splitAtSteps(text,offset,ends,maxHeight,measure,hint){let start=upperBound(ends,offset)-1;if(ends[start]!==offset)throw Error('문자 경계를 확인할 수 없습니다.');let count=ends.length-1-start;if(!count)return 0;let guess=Math.max(1,Math.min(count,upperBound(ends,offset+Math.max(1,hint||1024))-1-start)),lo=0,hi=count,step=1;
 function* fits(i){if(i===0)return true;let v=measure(text.slice(offset,ends[start+i]));yield {phase:'fit'};return v<=maxHeight}
 if(measure.prefetch){let texts=[];for(let k of [-31,-15,-7,-3,-2,-1,0,1,2,3,7,15,31]){let i=Math.max(1,Math.min(count,guess+k));texts.push(text.slice(offset,ends[start+i]))}measure.prefetch(texts);yield {phase:'batch'}}
 if(yield* fits(guess)){lo=guess;if(lo===count)return text.length-offset;hi=Math.min(count,lo+step);while(yield* fits(hi)){lo=hi;if(lo===count)return text.length-offset;step*=2;hi=Math.min(count,lo+step)}}else{hi=guess;lo=Math.max(0,hi-step);while(!(yield* fits(lo))){hi=lo;step*=2;lo=Math.max(0,hi-step)}}
 while(lo+1<hi){let mid=(lo+hi)>>>1;if(yield* fits(mid))lo=mid;else hi=mid}
 let end=ends[start+lo]-offset;if(!end)throw Error('본문 한 글자도 배치할 수 없습니다.');let left=text.slice(offset);
 if(end<left.length&&!/\s/u.test(left[end])&&!/\s/u.test(left[end-1])){let prefix=left.slice(0,end),last=Math.max(prefix.lastIndexOf(' '),prefix.lastIndexOf('\n'),prefix.lastIndexOf('\t')),candidate=offset+last+1;if(last>=0&&end-last<40&&last+1>0&&ends[upperBound(ends,candidate)-1]===candidate){let a=measure(prefix.slice(0,last+1));yield {phase:'fit'};let b=measure(prefix);yield {phase:'fit'};if(a>=b-1)end=last+1}}
 return end
}
// Do not let the foot/endnote label become the first character of the next
// frame when a preceding source word belongs with it. Long unbroken source
// runs retain at least the final grapheme; explicit newlines stay intentional.
function noteBoundaryCut(text,cut,info){
 if(!info||cut<=0||cut>=text.length||!info.mapping.has(text[cut]))return cut;
 let j=cut;while(j>0&&info.mapping.has(text[j-1]))j--;
 if(j===0)return 0;
 let prefix=text.slice(0,j);if(/[\r\n]$/.test(prefix))return j;
 let word=prefix.match(/[^\s]+[ \t]*$/u);
 if(word&&word[0].length<=40)return word.index;
 let g=Array.from(seg.segment(prefix.trimEnd())).at(-1);return g?g.index:j;
}
function* reflowStorySteps(doc,id,text,caret,affinity="forward",mode='auto',excludeExtra=()=>false,startAt=0,reuseSuffix=false,cooperative=false){
 if(!canFlow(doc,id))throw Error('현재 문서의 본문을 안전하게 자동 배치할 수 없습니다.');
 if(doc.meta.keyMap.has('GYO_NOTE'))mode='keep';
 let old=storyItems(doc,id),noteInfo=noteStoryInfo(doc,old),links=validateStoryLinks(doc,old,text),base=old[startAt].e,first=old[0].i,newItems=old.slice(0,startAt).map(x=>x.e),offset=newItems.reduce((n,e)=>n+e.text.length,0),left=text.slice(offset),target=null,boundaryBase=offset,boundaryText=left,boundaries=left.length>=10000&&!links.size&&!noteInfo?graphemeEnds(left):null,meta=readDocumentMeta(doc),ex=e=>storyId(e)===id||excludeExtra(e);
 if(doc.meta.keyMap.has('GYO_NOTE'))validateNoteText(noteInfo,text);
 let oldOffsets=null,oldDelta=0,stableSuffixStart=Infinity;
 if(reuseSuffix){
  oldOffsets=new Map();let n=0;for(let [j,x] of old.entries()){oldOffsets.set(n,j);n+=x.e.text.length}
  let oldText=old.map(x=>x.e.text).join('');oldDelta=text.length-oldText.length;
  let common=0,limit=Math.min(text.length,oldText.length);while(common<limit&&text.charCodeAt(text.length-1-common)===oldText.charCodeAt(oldText.length-1-common))common++;
  stableSuffixStart=oldText.length-common;
 }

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
   try{let reserveCache=new Map(), reserve=t=>{if(!noteInfo?.feet.length)return 0;let included=noteInfo.feet.filter(c=>t.includes(c)),k=included.join('');if(!k)return 0;if(!reserveCache.has(k)){let refs=included.map(c=>noteInfo.index.byId.get(c.charCodeAt(0)-0xe000));let mm=footnoteReservation(doc,meta,pg,refs,e=>Math.max((1.1+Math.max(0,rawRows(e).length-1)*e.step)*e.pt*25.4/72,makeNativeRichMeter(e.text,[],e,'Pretendard',false,{integerAdvances:'upper',weight:400,tracking:'normal'}).height(0,e.text.length,e.w)));reserveCache.set(k,mm*96/25.4)}return reserveCache.get(k)};let measureBody=(t,adapt=false)=>m.height(noteInfo?noteInfo.project(t):t,adapt,remaining*96/25.4-.5*96/25.4-reserve(t)),measure=(t,adapt=false)=>measureBody(t,adapt)+reserve(t);if(reuseSuffix&&boundaries&&!noteInfo&&!links.size&&mode==='auto'&&newItems.length-startAt>=3&&plainGraphemeSafe(boundaryText))measure.prefetch=ts=>m.prefetchRaw(ts,remaining*96/25.4-.5*96/25.4);let bound=Math.floor(remaining*96/25.4)-2;cut=cooperative?(boundaries?(yield* splitAtSteps(boundaryText,offset-boundaryBase,boundaries,bound,measure,old[newItems.length]?.e.text.length)):(yield* splitSteps(left,bound,measure))):(boundaries?splitAt(boundaryText,offset-boundaryBase,boundaries,bound,measure,old[newItems.length]?.e.text.length):split(left,bound,measure));if(cut<left.length&&left[cut]==='\n')cut++;cut=noteBoundaryCut(left,safeLinkCut(left,cut,links),noteInfo);if(!cut&&left.length)continue;part=left.slice(0,cut);let needed=t=>Math.max(base.pt*25.4/72*base.step+1,measureBody(t,true)*25.4/96+.5),fits=t=>needed(t)+reserve(t)*25.4/96<=remaining+.001;h=needed(part);if(cooperative)yield {phase:'height'};if(!fits(part)){let bound=Math.floor(remaining*96/25.4)-2;let adaptive=t=>measure(t,true);if(!noteInfo){
 // A completed hard paragraph has no shaping or wrap dependency on any text
 // following its LF. The same native upper meter is mandatory for every accepted
 // slot. Once its completed prefix exceeds the slot, longer binary-search
 // probes can be rejected without shaping thousands of irrelevant characters.
 // Include the LF, not an artificial wrap point. No cutoff is stored as layout.
 let cap=Infinity;
 if(plainGraphemeSafe(left)&&left.length>cut+128){
  const lf=left.indexOf('\n',cut+64);
  if(lf>=0&&lf<cut+640&&m.nativeOnly(left.slice(0,lf+1))>bound)cap=lf+1;
 }
 adaptive.decision=t=>t.length>=cap?bound+1:m.height(t,true,remaining*96/25.4-.5*96/25.4,bound);
}cut=cooperative?(yield* splitSteps(left,bound,adaptive)):split(left,bound,adaptive);if(cut<left.length&&left[cut]==='\n'&&fits(left.slice(0,cut+1)))cut++;cut=noteBoundaryCut(left,safeLinkCut(left,cut,links),noteInfo);if(!cut&&left.length)continue;part=left.slice(0,cut);h=needed(part);if(!fits(part))throw Error('최종 출력의 문단 높이가 배치 공간을 넘습니다.')}}catch(err){if(left.length&&err.message.includes('폭'))continue;throw err}finally{m.close()}
   e.text=part;e.h=h;newItems.push(e);
   if(target===null&&(caret<offset+cut||caret===offset+cut&&(cut===left.length||affinity==="backward")))target={slot:newItems.length-1,position:Math.max(0,caret-offset),page:pg};
   offset+=cut;left=left.slice(cut);if(!left){stop=true;break}
   // Same unchanged UTF-16 suffix, same next original physical slot:
   // further layout is already known. Preserve existing slot records.
   if(oldOffsets&&offset-oldDelta>=stableSuffixStart){let j=oldOffsets.get(offset-oldDelta),prev=old[j-1]?.e;
    if(j===newItems.length&&j<old.length&&prev&&prev.page===e.page&&prev.x===e.x&&prev.y===e.y&&prev.w===e.w){
     for(let k=j;k<old.length;k++){let x=old[k].e,n=x.text.length;newItems.push(x);if(target===null&&(caret<offset+n||caret===offset+n&&(k===old.length-1||affinity==='backward')))target={slot:newItems.length-1,position:Math.max(0,caret-offset),page:x.page};offset+=n}
     left='';stop=true;break
    }
   }
   yield {completed:newItems.length-startAt,remaining:left.length,page:pg}
  }
 }
 if(!stop||!newItems.length)throw Error('안전한 본문 배치 공간이 없습니다.');
 let indexes=replaceStory(doc,old,newItems,meta);target??={slot:newItems.length-1,page:newItems.at(-1).page,position:newItems.at(-1).text.length};return{index:indexes[target.slot],page:target.page,position:target.position}
}
function reflowStoryCore(...args){let g=reflowStorySteps(...args),r;while(!(r=g.next()).done){}return r.value}
// Private ordinary-flow transaction. Nothing in the original document changes
// until the host explicitly adopts a complete result for its current revision.
export function createAtomicFlowTask(original,i,value,caret,mode='auto'){
 let id=storyId(original.items[i]),a=id?storyItems(original,id):[],start=plainEditStart(original,a,i,mode,false);
 if(start<0||a.length-start<12||!plainGraphemeSafe(value)||!a.every(x=>plainGraphemeSafe(x.e.text)))return null;
 let doc=cloneLinkedFlow(original),full='',before=0;for(let {e,i:j}of a){if(j===i){before=full.length;full+=value}else full+=e.text}
 let epoch=flowFontEpoch,g=reflowStorySteps(doc,id,full,before+caret,'forward',mode,()=>false,start,true,true),cancelled=false,complete=false;
 return {original,doc,value,before,id,advance(maxSlots=Infinity,budget=Infinity){if(cancelled)throw Error('flow-task-cancelled');if(flowFontEpoch!==epoch)throw Error('flow-font-change');let t=performance.now(),r,n=0;do{r=g.next();if(r.value?.completed!==undefined)n++;if(r.done){complete=true;return {done:true,result:r.value,doc}}}while(n<maxSlots&&performance.now()-t<budget);return {done:false,progress:r.value}},
 cancel(){if(!cancelled&&!complete){cancelled=true;g.return()}},
 map(position,affinity='forward'){let absolute=before+Math.max(0,Math.min(value.length,position)),n=0,rows=storyItems(doc,id);for(let j=0;j<rows.length;j++){let {e,i}=rows[j],end=n+e.text.length;if(absolute<end||absolute===end&&(affinity==='backward'||j===rows.length-1))return {index:i,page:e.page,position:absolute-n};n=end}let {e,i}=rows.at(-1);return {index:i,page:e.page,position:e.text.length}}
 };
}
// Native flowing pictures: a narrow all-ordinary sequence, never a detached
// visual/wizard/teacher object. Physical order is explicit and checked before
// replacing anything. No additional document metadata is invented.
const pictureFlowKeys=new Set(['GYO_FOLIO','GYO_LAYOUT','GYO_LAYOUT_H','GYO_SHEET','GYO_SHEET_H','GYO_GRID','GYO_BLOCK','GYO_FILL_COLUMN','GYO_SIZED','GYO_GAP','GYO_FONT','GYO_KWORD']);
export function cloneLinkedFlow(d){return {...d,items:d.items.map(e=>({...e})),images:[...d.images],meta:tailInfo(d.tail)}}
function objectFrame(meta,e){return pageFrames(meta,e.page).findIndex(f=>e.x>=f.x-.02&&e.x+e.w<=f.x+f.w+.02&&e.y>=f.y-.02&&e.y+e.h<=f.b+.02)}
function pictureGap(d,i){let a=itemMeta(d,i,'GYO_BLOCK')?.trim().split(/\s+/);if(a?.length!==6||a[0]!=='GYO_BLOCK'||a[1]!==String(i)||a[2]!=='31'||!['0','1'].includes(a[3])||!/^[0-9.eE+\-]+$/.test(a[4])||!Number.isFinite(+a[4])||+a[4]<0||!/^[0-9.eE+\-]+$/.test(a[5]))return null;let gap=+a[5];return gap===-1||Number.isFinite(gap)&&gap>=0&&gap<=30?gap:null}
function pictureUnit(d,i){let e=d.items[i],m=d.meta.objectMap.get(i),fill=m?.get('GYO_FILL_COLUMN')?.trim(),sized=m?.get('GYO_SIZED')?.trim(),gap=pictureGap(d,i);if(!e||e.kind!==5||e.type||e.idx||!e.group||!/^\d+$/.test(e.data)||!d.images[+e.data-1]||!Number.isFinite(e.w/e.h)||e.w<=0||e.h<=0||d.items.filter(x=>x.group===e.group).length!==1||gap===null||!fill&&!sized||m?.size!==1+Number(!!fill)+Number(!!sized)||fill&&fill!==('GYO_FILL_COLUMN '+i)||sized&&sized!==('GYO_SIZED '+i))return null;return {kind:'image',group:e.group,sized:!!sized}}
export function linkedFlowPlan(d){
 try{
  if([...d.meta.keyMap.keys()].some(k=>!pictureFlowKeys.has(k)))return null;
  let meta=readDocumentMeta(d),seen=new Set(),units=[],records=[],storyChecks=new Map();
  for(let [i,e]of d.items.entries()){let id=storyId(e),u=id?{kind:'story',id}:pictureUnit(d,i);if(!u)return null;if(id){if(!storyChecks.has(id))storyChecks.set(id,canMixedFlow(d,id,storyId));if(!storyChecks.get(id))return null;}let frame=objectFrame(meta,e);if(frame<0)return null;records.push({i,e,frame,u,key:id?'s:'+id:'p:'+u.group})}
  records.sort((a,b)=>a.e.page-b.e.page||a.frame-b.frame||a.e.y-b.e.y||a.i-b.i);
  let last=null,previous=null;
  for(let q of records){if(previous&&q.e.page===previous.e.page&&q.frame===previous.frame&&q.e.y<previous.e.y+previous.e.h-.02)return null;
   if(q.key!==last){if(seen.has(q.key))return null;seen.add(q.key);units.push({...q.u,indices:[]});last=q.key}
   units.at(-1).indices.push(q.i);previous=q;
  }
  if(units.some(u=>{if(u.kind!=='story')return false;let rows=storyItems(d,u.id);return u.indices.some((i,j)=>i!==rows[j].i)}))return null;
  return units;
 }catch{return null}
}
function unitRows(d,u){return u.kind==='story'?storyItems(d,u.id):d.items.map((e,i)=>({e,i})).filter(x=>x.e.kind===5&&x.e.group===u.group)}
function unitTail(d,u){if(!u)return null;let q=unitRows(d,u).at(-1);if(!q)throw Error('연결 개체가 없습니다.');let gap=u.kind==='image'?pictureGap(d,q.i):persistedBodyGap(d,q.i);return {e:q.e,gap:gap!==null&&gap>=0?gap:layout(d,q.e.page).gap}}
function ensureLinkedPage(d,pg){while(d.pages<=pg){if(d.pages>=2000)throw Error('쪽 수 한도를 초과했습니다.');let next=d.pages++,meta=readDocumentMeta(d),src=meta.sheets[next-1];if(src){let v=[src.left,src.right,src.top,src.bottom,src.gap,src.gutter,src.columns].join(' ');d.tail+='\nGYO_SHEET'+(src.landscape?'_H':'')+' '+next+' '+v+'\n';if(src.regions.length)d.tail+='GYO_GRID '+next+' '+src.regions.length+' '+src.regions.map(q=>[q.end,q.gutter,q.weights.length,...q.weights].join(' ')).join(' ')+'\n';d.meta=tailInfo(d.tail)}}}
function linkedSlot(d,previous,preferredPage,measure){
 let pg=Math.max(preferredPage,previous?.e.page??preferredPage);
 for(;pg<2000;pg++){
  ensureLinkedPage(d,pg);let meta=readDocumentMeta(d),fs=pageFrames(meta,pg),first=previous?.e.page===pg?objectFrame(meta,previous.e):0;if(first<0)throw Error('연결 개체의 단을 확인할 수 없습니다.');
  for(let j=first;j<fs.length;j++){let f=fs[j],y=previous?.e.page===pg&&j===first?Math.max(f.y,previous.e.y+previous.e.h+previous.gap):f.y,sz=measure(f);if(sz.w>0&&sz.h>0&&sz.w<=f.w+.001&&y+sz.h<=f.b+.001)return {page:pg,x:f.x,y,w:sz.w,h:sz.h,fit:f.w}}
 }
 throw Error('연결 개체를 배치할 쪽이 없습니다.')
}
function moveLinkedImage(d,u,previous,preferredPage,ratio=0){
 let q=unitRows(d,u)[0];if(!q)throw Error('연결 그림이 없습니다.');let e=q.e,rr=ratio||e.w/e.h,limit=itemMeta(d,q.i,'GYO_SIZED')?e.w:Infinity;
 let p=linkedSlot(d,previous,preferredPage,f=>{let w=Math.min(f.w,(f.b-f.y)*rr,limit);return{w,h:w/rr}});Object.assign(e,{page:p.page,x:p.x,y:p.y,w:p.w,h:p.h});
 let row=itemMeta(d,q.i,'GYO_BLOCK');if(!row)throw Error('연결 그림 정보가 없습니다.');let continuation=previous&&p.page>previous.e.page?1:0,updated='GYO_BLOCK '+q.i+' 31 '+continuation+' '+p.fit+' '+pictureGap(d,q.i);
 d.tail=d.tail.replace(row,row.replace(row.trim(),updated));d.meta=tailInfo(d.tail);return p;
}
function skipUnits(units){let stories=new Set(units.filter(x=>x.kind==='story').map(x=>x.id)),images=new Set(units.filter(x=>x.kind==='image').map(x=>x.group));return e=>stories.has(storyId(e))||e.kind===5&&images.has(e.group)}
function reflowFollowing(d,units,previous,mode){
 for(let [j,u]of units.entries()){
  if(u.kind==='image')moveLinkedImage(d,u,previous,previous?.e.page??0);
  else{let rows=storyItems(d,u.id),first=rows[0];if(!first)throw Error('후속 본문이 없습니다.');let text=rows.map(x=>x.e.text).join(''),minimum=Math.max(7,first.e.pt*25.4/72*first.e.step+1),p=linkedSlot(d,previous,previous?.e.page??first.e.page,f=>({w:f.w,h:minimum}));Object.assign(first.e,{page:p.page,x:p.x,y:p.y,w:p.w,h:minimum});reflowStoryCore(d,u.id,text,text.length,'forward',mode,skipUnits(units.slice(j+1)))}
  previous=unitTail(d,u);
 }
}
function orderLinkedRecords(d,units){
 let indices=units.flatMap(u=>unitRows(d,u).map(x=>x.i));
 if(indices.length!==d.items.length||new Set(indices).size!==indices.length)throw Error('연결 개체 순서를 확인할 수 없습니다.');
 if(indices.some((i,j)=>i!==j)){let map=new Map(indices.map((i,j)=>[i,j])),tail='\n';for(let r of d.meta.rows){if(r.id!==undefined){if(!map.has(r.id))throw Error('연결 메타데이터를 보호할 수 없습니다.');tail+=remapIndexedRecord(r.line,map.get(r.id))}else tail+=r.line;if(!tail.endsWith('\n'))tail+='\n'}d.items=indices.map(i=>d.items[i]);d.tail=tail;d.meta=tailInfo(tail)}
 if(!linkedFlowPlan(d))throw Error('연결 본문과 그림이 서로 겹칩니다.')
}
export function insertLinkedFlowImage(source,im,pg,anchor={},mode='auto'){
 const p=linkedFlowPlan(source);if(!p)return null;
 let d=cloneLinkedFlow(source),at=p.findIndex(u=>u.kind==='story'&&u.id===anchor.story||u.kind==='image'&&u.group===anchor.group);
 if(at<0){at=-1;for(let j=0;j<p.length;j++)if(unitTail(d,p[j]).e.page<=pg)at=j}
 let previous=unitTail(d,p[at]);if(previous?.e.page>pg)throw Error('그림을 현재 쪽의 본문 뒤에 배치할 수 없습니다.');
 let n=d.images.findIndex(x=>x.mime===im.mime&&x.bytes.length===im.bytes.length&&x.bytes.every((v,j)=>v===im.bytes[j]));if(n<0){d.images.push({bytes:im.bytes,mime:im.mime});n=d.images.length-1}
 let group=newGroup(d),i=appendItem(d,makeItem({page:pg,kind:5,x:0,y:0,w:1,h:1,group,data:String(n+1)})),u={kind:'image',group};
 d.tail+='\nGYO_BLOCK '+i+' 31 0 0 -1\nGYO_FILL_COLUMN '+i+'\n';d.meta=tailInfo(d.tail);let pos=moveLinkedImage(d,u,previous,pg,im.width/im.height);
 if(pos.page!==pg)throw Error('현재 쪽에 그림을 놓을 공간이 부족합니다. 새 쪽을 추가한 뒤 붙여넣으세요.');
 reflowFollowing(d,p.slice(at+1),unitTail(d,u),mode);
 if(d.pages!==source.pages)throw Error('그림 뒤의 본문이 현재 쪽에 들어가지 않습니다. 새 쪽을 추가한 뒤 붙여넣으세요.');
 let units=[...p.slice(0,at+1),u,...p.slice(at+1)];orderLinkedRecords(d,units);
 return {doc:d,index:d.items.findIndex(x=>x.group===group&&x.kind===5)};
}
// The original renderer retains user-sized image width, clears fill-column
// and reflows followers. The only new flag here is the existing GYO_SIZED.
export function linkedPicturePresent(d){return (d.meta.keyMap.has('GYO_FILL_COLUMN')||d.meta.keyMap.has('GYO_SIZED'))&&d.items.some((e,i)=>e.kind===5&&itemBlock(d,i)===31)}
export function linkedImageTarget(d,i){
 if(!d.items[i]||!pictureUnit(d,i))return null;let plan=linkedFlowPlan(d),e=d.items[i],at=plan?.findIndex(u=>u.kind==='image'&&u.group===e.group)??-1;if(at<0)return null;
 let meta=readDocumentMeta(d),f=pageFrames(meta,e.page)[objectFrame(meta,e)],ratio=e.w/e.h;if(!f)return null;
 return {ok:true,linked:true,i,e,image:d.images[+e.data-1],block:31,sized:!!itemMeta(d,i,'GYO_SIZED'),maxWidth:Math.min(f.w,(f.b-f.y)*ratio),plan,at}
}
export function setLinkedImageGap(source,i,gap,mode='auto'){
 let st=linkedImageTarget(source,i);if(!st)throw Error('연결 그림의 문서 구조를 확인할 수 없습니다.');
 if(gap!==-1&&(!Number.isFinite(gap)||gap<0||gap>30))throw Error('아래 간격은 0–30 mm입니다.');
 if(pictureGap(source,i)===gap)return {doc:source,index:i,changed:false};
 let d=cloneLinkedFlow(source),u=st.plan[st.at],row=itemMeta(d,i,'GYO_BLOCK'),parts=row.trim().split(/\s+/);parts[5]=String(gap);
 d.tail=d.tail.replace(row,row.replace(row.trim(),parts.join(' ')));d.meta=tailInfo(d.tail);
 reflowFollowing(d,st.plan.slice(st.at+1),unitTail(d,u),mode);orderLinkedRecords(d,st.plan);
 return {doc:d,index:d.items.findIndex(x=>x.group===u.group&&x.kind===5),changed:true};
}
function editLinkedImage(source,i,{width=null,image=null,requireExact=true}={},mode='auto'){
 let st=linkedImageTarget(source,i);if(!st)throw Error('연결 그림의 안전한 본문 순서를 확인할 수 없습니다.');
 let d=cloneLinkedFlow(source),u=st.plan[st.at],e=d.items[i],ratio=e.w/e.h,previous=unitTail(d,st.plan[st.at-1]);
 if(image){ratio=image.width/image.height;if(!Number.isFinite(ratio)||ratio<=0)throw Error('그림 비율 오류');let n=d.images.findIndex(x=>x.mime===image.mime&&x.bytes.length===image.bytes.length&&x.bytes.every((v,j)=>v===image.bytes[j]));if(n<0){d.images.push({bytes:image.bytes,mime:image.mime});n=d.images.length-1}e.data=String(n+1);e.h=e.w/ratio}
 if(width!==null){
  if(!Number.isFinite(width)||width<.5||width/ratio<.5||width>st.maxWidth+.001)throw Error('그림의 크기는 현재 단의 범위 안에서 지정하세요.');
  e.w=width;e.h=width/ratio;for(let k of ['GYO_SIZED','GYO_FILL_COLUMN']){let row=itemMeta(d,i,k);if(row)d.tail=d.tail.replace(row,'')}d.tail+='\nGYO_SIZED '+i+'\n';d.meta=tailInfo(d.tail);
 }
 let pos=moveLinkedImage(d,u,previous,previous?.e.page??st.e.page,ratio);
 if(width!==null&&requireExact&&Math.abs(pos.w-width)>.00001)throw Error('연결된 단의 너비에 맞는 크기를 지정하세요.');
 reflowFollowing(d,st.plan.slice(st.at+1),unitTail(d,u),mode);orderLinkedRecords(d,st.plan);
 let index=d.items.findIndex(x=>x.group===u.group&&x.kind===5),target=d.items[index];if(!target)throw Error('연결 그림의 위치를 확인할 수 없습니다.');
 return {doc:d,index,width:target.w,height:target.h};
}
export function resizeLinkedFlowImage(source,i,width,mode='auto',requireExact=true){return editLinkedImage(source,i,{width,requireExact},mode)}
export function replaceLinkedFlowImage(source,i,image,mode='auto'){return editLinkedImage(source,i,{image},mode)}
function uniformOrdinaryRows(rows){let base=rows[0]?.e,keys=['pt','step','bold','align','fg','bg','stroke','idx'];return !!base&&rows.every(({e})=>keys.every(k=>e[k]===base[k]))}
// Only continue across consecutive real frames in reading order. Explicit
// per-page paper orientation, column widths and regional gutters are honored.
const plainFrameKeys=new Set(['GYO_LAYOUT','GYO_LAYOUT_H','GYO_SHEET','GYO_SHEET_H','GYO_GRID','GYO_FOLIO']);
function contiguousOrdinaryRows(source,rows){
 const meta=readDocumentMeta(source);let last=null;
 for(const {e} of rows){const frames=pageFrames(meta,e.page),j=objectFrame(meta,e),f=frames[j];
  if(j<0||Math.abs(e.x-f.x)>.0001||Math.abs(e.w-f.w)>.0001)return false;
  if(last&&(!(e.page===last.page&&j===last.j+1||e.page===last.page+1&&last.j===last.n-1&&j===0)||Math.abs(e.y-f.y)>.0001))return false;
  last={page:e.page,j,n:frames.length}
 }return true
}
function packedOrdinaryPlan(source){try{
 if(source.images.length||[...source.meta.keyMap.keys()].some(k=>!plainFrameKeys.has(k)))return null;
 let p=linkedFlowPlan(source);if(!p||p.length<2||p.some(u=>u.kind!=='story'))return null;
 if(source.items.some(e=>e.kind||e.type||e.group||e.idx!==-3)||p.some(u=>!uniformOrdinaryRows(unitRows(source,u))||!contiguousOrdinaryRows(source,unitRows(source,u))))return null;
 // Only follow a genuinely contiguous existing flow seam, not arbitrary
 // independent paragraphs or intentional gaps. Trial is private.
 let d=cloneLinkedFlow(source);for(let j=1;j<p.length;j++){let first=unitRows(d,p[j])[0]?.e,prev=unitTail(d,p[j-1]);if(!first)return null;let minimum=Math.max(7,first.pt*25.4/72*first.step+1),slot=linkedSlot(d,prev,prev.e.page,f=>({w:f.w,h:minimum}));if(slot.page!==first.page||Math.abs(slot.x-first.x)>.0001||Math.abs(slot.w-first.w)>.0001||Math.abs(slot.y-first.y)>.0001)return null}return p}catch{return null}
}
export function insertLinkedParagraph(source,i,mode='auto'){
 let id=storyId(source.items[i]),a=id?storyItems(source,id):[],at=a.findIndex(x=>x.i===i);
 if(mode!=='auto'||at<0||source.images.length||[...source.meta.keyMap.keys()].some(k=>!plainFrameKeys.has(k)))return null;
 const pack=source.items.length===a.length?linkedFlowPlan(source):packedOrdinaryPlan(source),unit=pack?.findIndex(u=>u.id===id)??-1;
 if(unit<0||a.length<2&&pack.length<2||a.some(({e})=>e.kind||e.type||e.group||e.idx!==-3||!e.text)||!uniformOrdinaryRows(a)||!contiguousOrdinaryRows(source,a))return null;
 // The native command appends an independent paragraph after the selected
 // physical body-block. Keep all preceding fragments and their source exact.
 let d=cloneLinkedFlow(source),previous=null,anchor=d.items[i],suffix=a.slice(at+1),after=[],units=[...pack.slice(0,unit),{kind:'story',id}];if(suffix.length){let next=newStory();for(let x of suffix)d.items[x.i].data=next;after.push({kind:'story',id:next})}
 after.push(...pack.slice(unit+1));previous={e:anchor,gap:layout(d,anchor.page).gap};let pos=linkedSlot(d,previous,anchor.page,f=>({w:f.w,h:8})),fresh=newStory(),newUnit={kind:'story',id:fresh};d.items.push(makeItem({page:pos.page,x:pos.x,y:pos.y,w:pos.w,h:8,pt:11.5,idx:-3,text:'',data:fresh}));
 reflowFollowing(d,after,unitTail(d,newUnit),mode);units.push(newUnit,...after);orderLinkedRecords(d,units);
 if(after.length&&!packedOrdinaryPlan(d))throw Error('문단 뒤의 연속 배치를 정확히 확인할 수 없습니다.');
 return {doc:d,index:d.items.findIndex(e=>storyId(e)===fresh),story:fresh}
}
export function reflowStory(doc,id,text,caret,affinity='forward',mode='auto'){
 let plan=linkedPicturePresent(doc)?linkedFlowPlan(doc):packedOrdinaryPlan(doc),at=plan?.findIndex(u=>u.kind==='story'&&u.id===id)??-1;
 if(at<0||at===plan.length-1)return reflowStoryCore(doc,id,text,caret,affinity,mode);
 // Follow only a validated sequence; build privately and publish as a single transaction.
 let after=plan.slice(at+1),snapshot=(d)=>after.flatMap(u=>unitRows(d,u).map(({i,e})=>[i,e.page,e.x,e.y,e.w,e.h,e.data,e.text])),before=JSON.stringify(snapshot(doc)),d=cloneLinkedFlow(doc),r=reflowStoryCore(d,id,text,caret,affinity,mode,skipUnits(after)),target=d.items[r.index];
 reflowFollowing(d,after,unitTail(d,plan[at]),mode);orderLinkedRecords(d,plan);
 let index=d.items.indexOf(target);if(index<0)throw Error('본문 커서를 복원할 수 없습니다.');
 let changed=d.pages!==doc.pages||JSON.stringify(snapshot(d))!==before;Object.assign(doc,{items:d.items,pages:d.pages,tail:d.tail,meta:d.meta,images:d.images});
 return {...r,index,linkedFlow:changed}
}
// Editing a sole ordinary story cannot change preceding source
// ranges. Recompute the preceding and edited slots together so the seam is
// measured normally; never regenerate already laid-out, untouched pages.
// Scope excludes linked objects, notes, styling, grids and protected roles.
// Any old unsafe frame remains subject to the ordinary PDF preflight.
// Only uniform, fully inherited ordinary paragraph roles using the bundled
// face qualify. Rich/protected/linked/foreign objects remain excluded.
function uniformStyledFlow(doc,a){if(a.length<80||!doc.meta.keyMap.has('GYO_SKIN')||[...doc.meta.keyMap.keys()].some(k=>!['GYO_LAYOUT','GYO_LAYOUT_H','GYO_FOLIO','GYO_SKIN','GYO_ROLE','GYO_FONT'].includes(k)))return false;
 try{let roles=doc.meta.keyMap.get('GYO_ROLE')||[],fonts=doc.meta.keyMap.get('GYO_FONT')||[],role=roles.length?itemMeta(doc,a[0].i,'GYO_ROLE')?.trim().split(/\s+/)[2]:'1';if(!/^[145]$/.test(role||'')||roles.length!==0&&roles.length!==a.length||fonts.length!==0&&fonts.length!==a.length)return false;
 let rules=new Map();for(let line of doc.meta.keyMap.get('GYO_SKIN')){let s=new Scanner(line);s.token();let id=s.number(),pt=s.number(),step=s.number(),fg=s.number(),bold=s.number(),face=s.q();if(!Number.isInteger(id)||id<1||id>8||rules.has(id)||pt<6||pt>48||step<1.05||step>3||!Number.isInteger(fg)||fg<0||fg>0xffffff||![0,1].includes(bold)||face.length>96||s.s.slice(s.p).trim())return false;rules.set(id,{pt,step,fg,bold,face})}
 let rule=rules.get(+role);if(!rule||rule.face!==''&&rule.face!=='Pretendard')return false;return a.every(({i,e})=>{let m=doc.meta.objectMap.get(i),font=itemMeta(doc,i,'GYO_FONT');return e.kind===0&&!e.group&&!e.type&&e.idx===-3&&e.pt===rule.pt&&e.step===rule.step&&e.bold===rule.bold&&[...(m?.keys()??[])].every(k=>k==='GYO_ROLE'||k==='GYO_FONT')&&(roles.length?itemMeta(doc,i,'GYO_ROLE')?.trim()===('GYO_ROLE '+i+' '+role):!itemMeta(doc,i,'GYO_ROLE'))&&itemFont(doc,i)==='Pretendard'&&(rule.face?font?.trim()===('GYO_FONT '+i+' "Pretendard"'):!font)})&&canFlow(doc,a[0].e.data)
 }catch{return false}
}
function plainEditStart(doc,a,i,mode,deletePrevious){
 let at=a.findIndex(x=>x.i===i);if(mode!=='auto'||a.length<4||at<0||doc.items.length!==a.length||doc.images.length||[...doc.meta.keyMap.keys()].some(k=>!['GYO_LAYOUT','GYO_LAYOUT_H','GYO_FOLIO'].includes(k))&&!uniformStyledFlow(doc,a))return -1;
 let m=readDocumentMeta(doc),frameOrder=-1,first=a[0].e,style=['pt','step','bold','align','fg','bg','stroke','idx'];
 if(m.layout.regions.length||m.layout.columns<1||a.some(({e})=>e.kind||e.type||e.group||e.data!==first.data||!e.text||style.some(k=>e[k]!==first[k])))return -1;
 for(let j=0;j<a.length;j++){let e=a[j].e,f=pageFrames(m,e.page),k=f.findIndex(x=>Math.abs(x.x-e.x)<.0001&&Math.abs(x.w-e.w)<.0001&&e.y>=x.y-.0001&&e.y+e.h<=x.b+.0001);
  if(k<0||j&&Math.abs(e.y-f[k].y)>.0001)return -1;let n=e.page*m.layout.columns+k;if(j&&n!==frameOrder+1)return -1;frameOrder=n;
 }
 // A short preceding fragment can involve an unmeasured paragraph/word
 // boundary. Retain full route rather than assuming a fixed prefix.
 let start=Math.max(0,at-(deletePrevious?2:1));if(start>0&&a[start].e.text.length<80)return 0;
 return start;
}
export function logicalEdit(doc,i,value,caret,deletePrevious=false,mode='auto'){
 let id=storyId(doc.items[i]),a=storyItems(doc,id),full='',before=0;
 for(let {e,i:j} of a){if(j===i){before=full.length;full+=value}else full+=e.text}
 let pos=before+caret;
 if(deletePrevious&&pos>0){let previous=seg.segment(full.slice(0,pos)).containing(pos-1);full=full.slice(0,previous.index)+full.slice(pos);pos=previous.index}
 let start=plainEditStart(doc,a,i,mode,deletePrevious),affinity=deletePrevious?"backward":"forward";return start>=0?reflowStoryCore(doc,id,full,pos,affinity,mode,()=>false,start,true):reflowStory(doc,id,full,pos,affinity,mode)
}

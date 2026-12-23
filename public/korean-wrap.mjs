const seg=new Intl.Segmenter('ko',{granularity:'grapheme'});
// Every code unit in this deliberately narrow BMP set is one grapheme.
export function plainGraphemeSafe(text){return /^[\x09\x0a\x20-\x7e\u00b7\u2013\u2014\u2018-\u201d\u3000-\u3003\u3008-\u3011\u3014-\u301f\uac00-\ud7a3]*$/u.test(text)}
export function* graphemeSegments(text){if(plainGraphemeSafe(text)){for(let index=0;index<text.length;index++)yield {index,segment:text[index]}}else yield* seg.segment(text)}
const close=/^[)\]}>〉》」』】〕〗〙〛）］｝”’!?！？.,、。，．:;：；%％°…‥]/u;
const open=/[(\[<{〈《「『【〔〖〘〚（［｛“‘]$/u;
const suffixes=['로부터','로서','로써','에서의','들에게','들에서','에게는','로는','이면서','이지만','라서','이므로','으로부터','에게서','으로서','으로써','에서부터','이라고','이라는','이라고는','이라는','입니다','습니다','했습니다','하였습니다','했습니다','됩니다','였습니다','한다','하다','하였다','했다','된다','되다','이다','이었다','있다','없다','하고','하며','해서','하여','에는','에서는','으로는','으로','에서','에게','까지','부터','처럼','보다','마저','조차','이라도','라도','의','은','는','이','가','을','를','에','도','만','와','과','로','께'];
const hangul=/^[가-힣\u1100-\u11ff]+$/u;
const cache=new Map(), MAX=512;
if(typeof document!=='undefined')document.fonts?.addEventListener('loadingdone',()=>cache.clear());
function remember(k,v){cache.set(k,v);if(cache.size>MAX)cache.delete(cache.keys().next().value);return v}
const fallback={lines:[],meanGap:0,huge:0,orphans:0,badPunctuation:0,wordSplits:0,shortFragments:0,overflow:0};
// Exact row discovery for a single bundled face, ordinary LTR BMP Hangul
// and ASCII. Binary-search DOM row boundaries instead of querying every glyph.
// The general grapheme/range path remains authoritative for all other text.
function plainDomRows(node,text,range,left,style){
 if(!/^[\x20-\x7e\n\uac00-\ud7a3]*$/u.test(text)||!/^["']?Pretendard["']?(?:,|$)/i.test(style.fontFamily)||style.direction!=='ltr'||style.textAlign!=='left')return null;
 const cache=new Map(),rect=i=>{if(cache.has(i))return cache.get(i);range.setStart(node,i);range.setEnd(node,i+1);let r=range.getBoundingClientRect(),x={key:Math.round(r.top*10)/10,right:r.right};cache.set(i,x);return x},groups=new Map();
 for(let start=0;start<text.length;){
  if(text[start]==='\n'){start++;continue}
  let end=text.indexOf('\n',start);if(end<0)end=text.length;
  while(start<end){
   let at=start,k=rect(at).key,last=rect(end-1).key;if(last<k)return null;
   if(last===k)at=end;
   else{let lo=start+1,hi=end;while(lo<hi){let mid=(lo+hi)>>>1;if(rect(mid).key===k)lo=mid+1;else hi=mid}at=lo}
   if(at<=start||rect(at-1).key!==k||at<end&&rect(at).key<=k)return null;
   let ink=at;while(ink>start&&text[ink-1]===' ')ink--;
   let right=ink>start?Math.max(left,rect(ink-1).right):left;
   if(ink>start&&rect(ink-1).key!==k)return null;
   let prev=groups.get(k);if(prev){prev.end=at;if(ink>start){prev.right=Math.max(prev.right,right);prev.inkEnd=ink}}else groups.set(k,{start,end:at,right,inkEnd:ink>start?ink:start});
   start=at
  }
 }
 return groups
}
export function wrapMetrics(el,{fast=false}={}){
 let node=el.firstChild;if(!node||node.nodeType!==3)return {...fallback};
 let text=node.textContent,st=getComputedStyle(el),r=el.getBoundingClientRect(),left=r.left+parseFloat(st.paddingLeft||0)+parseFloat(st.borderLeftWidth||0),width=r.width-parseFloat(st.borderLeftWidth||0)-parseFloat(st.borderRightWidth||0)-parseFloat(st.paddingLeft||0)-parseFloat(st.paddingRight||0),edge=left+width;
 if(width<=0)return {...fallback};let range=document.createRange(),quick=fast?plainDomRows(node,text,range,left,st):null,groups=quick??new Map();
 if(!quick)for(let p of graphemeSegments(text)){if(p.segment==='\n'||p.segment==='\r\n')continue;range.setStart(node,p.index);range.setEnd(node,p.index+p.segment.length);let rect=range.getBoundingClientRect(),key=Math.round(rect.top*10)/10,g=groups.get(key);if(!g){g={start:p.index,end:p.index,right:left,inkEnd:p.index};groups.set(key,g)}g.end=p.index+p.segment.length;if(!/^\s+$/u.test(p.segment)){g.right=Math.max(g.right,rect.right);g.inkEnd=g.end}}
 let rows=[...groups.values()].map(x=>({...x,text:text.slice(x.start,x.end),gap:Math.max(0,edge-x.right)/width,overflow:Math.max(0,x.right-edge)/width}));
 let gaps=[],wordSplits=0,orphans=0,shortFragments=0,badPunctuation=0,overflow=0;
 for(let i=0;i<rows.length;i++){let row=rows[i],next=rows[i+1],q=row.text.trim();overflow+=row.overflow>.005?1:0;if(next&&!/[\r\n]/.test(text.slice(row.end,next.start))){
  gaps.push(row.gap);let boundary=next.start,prev=text[boundary-1],cur=text[boundary];if(open.test(q))badPunctuation++;if(close.test(next.text.trim()))badPunctuation++;
  if(prev&&cur&&hangul.test(prev)&&hangul.test(cur)){wordSplits++;let l=boundary-1,r=boundary;while(l>0&&hangul.test(text[l-1]))l--;while(r<text.length&&hangul.test(text[r]))r++;let leftPart=text.slice(l,boundary),rightPart=text.slice(boundary,r);if(suffixes.includes(rightPart)||rightPart.length<=5&&suffixes.some(s=>s.length>1&&rightPart===s.slice(-rightPart.length)))orphans++;else if(leftPart.length<2||rightPart.length<2)shortFragments++}
 }}
 return {lines:rows,meanGap:gaps.length?gaps.reduce((a,b)=>a+b,0)/gaps.length:0,huge:gaps.filter(x=>x>=.25).length,orphans,badPunctuation,wordSplits,shortFragments,overflow};
}
function canonicalStyle(el,physicalWidthMm){
 const st=getComputedStyle(el),r=el.getBoundingClientRect(),width=r.width-parseFloat(st.borderLeftWidth||0)-parseFloat(st.borderRightWidth||0)-parseFloat(st.paddingLeft||0)-parseFloat(st.paddingRight||0),canon=physicalWidthMm>0?physicalWidthMm*96/25.4:width,ratio=width/canon||1;
 return {position:'fixed',left:'-10000px',top:'0',visibility:'hidden',width:canon+'px',fontFamily:st.fontFamily,fontWeight:st.fontWeight,fontStyle:st.fontStyle,textRendering:st.textRendering,fontSize:parseFloat(st.fontSize)/ratio+'px',lineHeight:st.lineHeight==='normal'?'normal':parseFloat(st.lineHeight)/ratio+'px',letterSpacing:st.letterSpacing==='normal'?'normal':parseFloat(st.letterSpacing)/ratio+'px',whiteSpace:'pre-wrap',overflowWrap:'anywhere',lineBreak:'strict',wordBreak:'keep-all',textAlign:'left',tabSize:'48px',border:0,padding:0,boxSizing:'border-box'};
}
function canonicalProbe(style,source){let q=document.createElement('div');q.lang='ko';Object.assign(q.style,style);q.textContent=source;document.body.append(q);return q}
export function chooseWrapPolicy(el,source=el.textContent,physicalWidthMm=null,mode='auto'){
 if(mode==='keep'||typeof source!=='string'||source.length<15||source.length>8192||!/[가-힣]/u.test(source))return 'keep-all';
 const style=canonicalStyle(el,physicalWidthMm),key=JSON.stringify([source,style.width,style.fontFamily,style.fontSize,style.fontWeight,style.fontStyle,style.lineHeight,style.letterSpacing,style.textRendering,style.tabSize,mode]);if(cache.has(key))return cache.get(key);const p=canonicalProbe(style,source);try{
  let fast=el.dataset.flowMetricProbe==='1',a=wrapMetrics(p,{fast});if(a.meanGap<.07&&!a.huge)return remember(key,'keep-all');p.style.wordBreak='normal';let b=wrapMetrics(p,{fast});
  // Keep the source intact. Relax only when visual gain exceeds added split cost, never
  // knowingly add suffix-only lines or illegal punctuation, and avoid additional lines.
  const score=m=>m.meanGap+.035*m.huge+.012*m.wordSplits+.065*m.shortFragments+2*m.orphans+2*m.badPunctuation+2*m.overflow;
  const safe=b.orphans<=a.orphans&&b.badPunctuation<=a.badPunctuation&&b.overflow<=a.overflow&&b.lines.length<=a.lines.length;
  return remember(key,safe&&score(b)+.012<score(a)?'normal':'keep-all');
 }finally{p.remove()}
}

// Narrow adaptive plan: only simple, single-line Korean text; never inserts a character.
export function selectiveKoreanRows(probe,source){
 if(source.length<15||source.length>1000||!plainGraphemeSafe(source)||/[\n\t\r]/.test(source)||!/[가-힣]/u.test(source))return null;
 const orig=wrapMetrics(probe),prior=orig.lines.slice(0,-1);if(!prior.length||Math.max(...prior.map(r=>r.gap))<.5)return null;
 const st=getComputedStyle(probe),width=probe.getBoundingClientRect().width,ctx=document.createElement('canvas').getContext('2d');ctx.font=[st.fontStyle,st.fontWeight,st.fontSize,st.fontFamily].join(' ');if(st.letterSpacing!=='normal'&&Math.abs(parseFloat(st.letterSpacing))>.001)return null;
 const gs=[...graphemeSegments(source)].map(x=>x.index);gs.push(source.length);const n=gs.length-1,rejected=new Set(),originalMax=Math.max(...prior.map(r=>r.gap));
 function split(at){let l=at,r=at;while(l>0&&hangul.test(source[l-1]))l--;while(r<source.length&&hangul.test(source[r]))r++;if(l===at||r===at)return {mid:false,forbidden:false};let tail=source.slice(at,r);return {mid:true,forbidden:at-l<2||r-at<2||suffixes.includes(tail)||tail.length<=5&&suffixes.some(x=>x.length>1&&tail===x.slice(-tail.length))};}
 const q=probe.cloneNode(false);Object.assign(q.style,{width:'max-content',whiteSpace:'pre',wordBreak:'normal',overflowWrap:'normal'});probe.parentElement.append(q);
 try{for(let attempt=0;attempt<8;attempt++){
  let dp=Array(n+1).fill(Infinity),next=Array(n+1).fill(-1);dp[n]=0;
  for(let i=n-1;i>=0;i--)for(let j=i+1;j<=n;j++){let t=source.slice(gs[i],gs[j]),v=t.trimEnd(),z=ctx.measureText(v).width;if(z>width-.25)break;if(!v.trim()||rejected.has(gs[i]+':'+gs[j]))continue;if(j<n&&(open.test(v)||close.test(source.slice(gs[j]).trimStart())))continue;let b=split(gs[j]);if(j<n&&b.forbidden)continue;let gap=Math.max(0,1-z/width),cost=(j===n?0:gap*gap+3*Math.max(0,gap-.25)**2+(b.mid?.055:0))+.04;if(cost+dp[j]<dp[i]){dp[i]=cost+dp[j];next[i]=j}}
  let rows=[],i=0;while(i<n&&next[i]>i){let j=next[i],t=source.slice(gs[i],gs[j]),v=t.trimEnd();rows.push({start:gs[i],end:gs[j],text:t,inkText:v,gap:1-ctx.measureText(v).width/width});i=j}
  if(i!==n||rows.length>orig.lines.length||rows.map(r=>r.text).join('')!==source||Math.max(...rows.slice(0,-1).map(r=>r.gap))>.4||Math.max(...rows.slice(0,-1).map(r=>r.gap))>=originalMax-.2)return null;
  // Canvas is only a cheap search hint. A platform's actual DOM glyph advances are authoritative.
  // If a candidate row does not physically fit, exclude its exact source range and solve again.
  let bad=0;for(let row of rows){q.textContent=row.inkText;const w=q.getBoundingClientRect().width;row.inkWidth=w;row.gap=Math.max(0,1-w/width);if(w>width+.005){rejected.add(row.start+':'+row.end);bad++}}
  if(bad)continue;const actualMax=Math.max(...rows.slice(0,-1).map(r=>r.gap));if(actualMax>.4||actualMax>=originalMax-.2)return null;return rows;
 }}finally{q.remove()}
 return null;
}

export function applyAdaptive(el,source=el.textContent,physicalWidthMm=null,mode='auto'){
 if(el.textContent!==source)el.textContent=source;
 el.dataset.adaptiveMode=mode;el.style.wordBreak=chooseWrapPolicy(el,source,physicalWidthMm,mode);el.style.overflowWrap='anywhere';el.style.lineBreak='strict';
 return []; // No synthetic LF; the source, selection indices and original explicit line breaks remain intact.
}
export function applyInputWrap(node,source,widthMm,mode='auto'){
 // A textarea keeps its real value. Only CSS line break policy changes; IME remains native.
 node.style.wordBreak=chooseWrapPolicy(node,source,widthMm,mode);node.style.overflowWrap='anywhere';node.style.lineBreak='strict';
}
// Reference-only translation of native safeio.rs boundary (width fit supplied by caller).
export function nativeBoundary(text,fit){if(fit>=text.length)return text.length;let cut=fit,space=Math.max(text.lastIndexOf(' ',fit-1),text.lastIndexOf('\t',fit-1));if(space>=0&&(space+1)*4>fit*3)cut=space+1;let simple=plainGraphemeSafe(text),bs=simple?null:new Set([0,...Array.from(seg.segment(text),x=>x.index+x.segment.length)]);while(cut>0){let ink=cut;while(ink>0&&/[ \t\u3000]/.test(text[ink-1]))ink--;if(ink&&open.test(text[ink-1]))cut=ink-1;else if((!simple&&!bs.has(cut))||close.test(text.slice(cut)))cut--;else break}return cut||(simple?Math.min(1,text.length):Array.from(seg.segment(text))[0]?.segment.length)||0}

export function freezeNativeDiagramRows(el){
 if(el.childElementCount||!el.textContent)return;
 const source=el.textContent,st=getComputedStyle(el),q=document.createElement('div');
 for(const k of ['fontFamily','fontSize','fontWeight','fontStyle','lineHeight','letterSpacing','lineBreak','textAlign','width'])q.style[k]=st[k];
 Object.assign(q.style,{position:'fixed',left:'-10000px',top:'0',visibility:'hidden',margin:'0',padding:'0',border:'0',boxSizing:'border-box',whiteSpace:'pre-wrap',wordBreak:'normal',overflowWrap:'anywhere'});document.body.append(q);
 let rows=[];try{for(const line of source.replace(/\r/g,'').split('\n')){if(!line){rows.push('');continue}q.textContent=line;let t=q.firstChild,r=new Range(),row='',y=null;for(const g of new Intl.Segmenter('ko',{granularity:'grapheme'}).segment(line)){r.setStart(t,g.index);r.setEnd(t,g.index+g.segment.length);let z=r.getBoundingClientRect().top;if(y!==null&&Math.abs(z-y)>1&&row){rows.push(row);row=''}y=z;row+=g.segment}rows.push(row)}}finally{q.remove()}
 el.textContent=rows.join('\n');el.style.whiteSpace='pre';el.style.overflowWrap='normal';el.style.wordBreak='normal';
}

export function canonicalPlainLinePlan(el,meta){
 const text=el.textContent,st=getComputedStyle(el),probe=document.createElement('div'),width=meta.w*96/25.4,size=meta.pt*96/72,advance=size*meta.step;
 if(!(width>0&&size>0&&advance>0)||text.length>24000)return null;
 Object.assign(probe.style,canonicalStyle(el,meta.w),{width:width+'px',fontSize:size+'px',lineHeight:String(meta.step),letterSpacing:el.style.letterSpacing||'normal',wordBreak:st.wordBreak,textAlign:st.textAlign,textRendering:st.textRendering,overflowWrap:'anywhere',lineBreak:st.lineBreak,whiteSpace:'pre-wrap',boxSizing:'border-box',padding:0,border:0,margin:0});
 probe.textContent=text;document.body.append(probe);const ref=probe.cloneNode(false),mark=document.createElement('span');Object.assign(ref.style,{width:'auto',whiteSpace:'pre',textAlign:'left'});ref.textContent='H';Object.assign(mark.style,{display:'inline-block',width:'0px',height:'0px',verticalAlign:'baseline'});ref.append(mark);document.body.append(ref);
 try{
 let rr=ref.getBoundingClientRect(),baseline=mark.getBoundingClientRect().top-rr.top,range=document.createRange();range.selectNodeContents(ref.firstChild);let refTop=range.getBoundingClientRect().top-rr.top,origin=probe.getBoundingClientRect(),node=probe.firstChild,at=0,last=-1,plan=[],tabs=[],requiredHeight=0,ctx=document.createElement('canvas').getContext('2d');
 let cap=size*1448/2048;const exact=/^\s*["']?Pretendard["']?(?:,|$)/.test(st.fontFamily)&&['400','500','600','700'].includes(st.fontWeight);if(!exact){ctx.font=[st.fontStyle,st.fontWeight,(size*32)+'px',st.fontFamily].join(' ');cap=ctx.measureText('H').actualBoundingBoxAscent/32;if(!(cap>0&&Number.isFinite(cap)))return null;}ctx.font=[st.fontStyle,st.fontWeight,size+'px',st.fontFamily].join(' ');if(meta.nativeFixed&&exact&&!/[\r\n\t]/.test(text)&&['normal','0px'].includes(st.letterSpacing)){
 const target=size*(.12+1448/2048),m=ctx.measureText(text);
 if(m.width>width+.02&&target+m.actualBoundingBoxDescent<=meta.h*96/25.4+.1){
  let p=probe.cloneNode(false);Object.assign(p.style,{whiteSpace:'pre',width:'max-content',overflowWrap:'normal',wordBreak:'normal'});p.textContent=text;document.body.append(p);try{let rr=p.getBoundingClientRect();if(rr.width>width+.02){return {text,rows:[{start:0,end:text.length,text,idx:0,x:0,y:target,baselineOffset:target-baseline,fitWidth:width}],tabs:[],width,size,advance,baseline,requiredHeight:target+m.actualBoundingBoxDescent,nativeFixedFit:true}}}finally{p.remove()}
 }
}let selective=meta.selective&&el.dataset.adaptiveMode && el.dataset.adaptiveMode!=='keep'&&st.textAlign==='left'&&st.wordBreak==='keep-all'?selectiveKoreanRows(probe,text):null;if(selective){for(let [idx,row] of selective.entries()){let target=idx*advance+(exact?size*(.12+1448/2048):size*.12+cap),m=ctx.measureText(row.inkText);if(target+m.actualBoundingBoxDescent>meta.h*96/25.4+.1)return null;requiredHeight=Math.max(requiredHeight,target+m.actualBoundingBoxDescent);plan.push({start:row.start,end:row.end,text:row.text,idx,x:0,y:target,baselineOffset:target-baseline});}return {text,rows:plan,tabs:[],width,size,advance,baseline,requiredHeight,adaptive:true}}for(let row of wrapMetrics(probe).lines){if(row.start<at||text.slice(at,row.start).trim())return null;range.setStart(node,row.start);range.setEnd(node,row.end);let rect=range.getBoundingClientRect(),idx=Math.max(0,Math.round((rect.top-origin.top-refTop)/advance));if(idx<=last||!Number.isFinite(idx))return null;let target=idx*advance+(exact?size*(.12+1448/2048):size*.12+cap),m=ctx.measureText(row.text.trim());if(!Number.isFinite(m.actualBoundingBoxDescent)||target+m.actualBoundingBoxDescent>meta.h*96/25.4+.1||target-m.actualBoundingBoxAscent+meta.y*96/25.4<-.25)return null;requiredHeight=Math.max(requiredHeight,target+m.actualBoundingBoxDescent);if(!row.text.includes('\t'))plan.push({start:row.start,end:row.end,text:row.text,idx,x:rect.left-origin.left,y:target,baselineOffset:target-baseline});
 else{let start=row.start;const part=(a,b)=>{if(b<=a)return;range.setStart(node,a);range.setEnd(node,b);let q=range.getBoundingClientRect();plan.push({start:a,end:b,text:text.slice(a,b),idx,x:q.left-origin.left,y:target,baselineOffset:target-baseline})};
  for(let k=row.start;k<row.end;k++)if(text[k]==='\t'){part(start,k);range.setStart(node,k);range.setEnd(node,k+1);let q=range.getBoundingClientRect();tabs.push({start:k,end:k+1,idx,x1:q.left-origin.left,x2:q.right-origin.left,y:target});start=k+1}part(start,row.end);}
 at=row.end;last=idx}
 if(text.slice(at).trim()||!plan.length)return null;
 // Native fixed grouped boxes only: preserve native word preference when automatic
 // CSS wrapping divides a Korean word at an otherwise avoidable boundary.
 if(meta.nativeWordBox&&exact&&!tabs.length&&text.length<=200&&!/[\r\t]/.test(text)&&!/(^\n|\n\n|\n$)/.test(text)&&plainGraphemeSafe(text)&&['normal','0px'].includes(st.letterSpacing)&&st.textAlign==='left'&&plan.length>1&&plan.some(row=>row.end<text.length&&/[가-힣]/.test(text[row.end-1])&&/[가-힣]/.test(text[row.end]))){
  const c400=document.createElement('canvas').getContext('2d');c400.font=[st.fontStyle,st.fontWeight,'400px',st.fontFamily].join(' ');c400.fontKerning='none';const limit=Math.max(1,Math.floor(meta.w*72/25.4*400/meta.pt)),nf=[],targetBase=size*(.12+1448/2048);let offset=0,need=0,valid=true;
  while(offset<text.length){let end=text.indexOf('\n',offset);if(end<0)end=text.length;let tail=text.slice(offset,end),lo=1,hi=tail.length;while(lo<hi){let mid=Math.ceil((lo+hi)/2);if(Math.round(c400.measureText(tail.slice(0,mid)).width)<=limit)lo=mid;else hi=mid-1}let cut=nativeBoundary(tail,lo);if(cut<=0){valid=false;break}let line=tail.slice(0,cut),m=ctx.measureText(line.trimEnd()),y=nf.length*advance+targetBase;let fitWidth=undefined;if(m.width>width+.02){if(line.trimEnd()!==line||Math.round(c400.measureText(line).width)>limit){valid=false;break}fitWidth=width}if(y+m.actualBoundingBoxDescent>meta.h*96/25.4+.1){valid=false;break}need=Math.max(need,y+m.actualBoundingBoxDescent);nf.push({start:offset,end:offset+cut,text:line,idx:nf.length,x:0,y,baselineOffset:y-baseline,...(fitWidth?{fitWidth}:{})});offset+=cut;if(offset===end&&end<text.length)offset++}
  function breaks(rows){return rows.filter(row=>row.end<text.length&&/[가-힣]/.test(text[row.end-1])&&/[가-힣]/.test(text[row.end])).length}
  if(valid&&offset===text.length&&nf.length===plan.length&&breaks(nf)<breaks(plan))return {text,rows:nf,tabs:[],width,size,advance,baseline,requiredHeight:need,nativeWordBox:true};
 }
 return {text,rows:plan,tabs,width,size,advance,baseline,requiredHeight}
 }finally{probe.remove();ref.remove()}
}

import {wrapMetrics,canonicalPlainLinePlan,chooseStructuredWrap} from './korean-wrap.mjs';
const metricCache=new Map();
if(typeof document!=='undefined'&&document.fonts)for(const e of ['loading','loadingdone','loadingerror'])document.fonts.addEventListener(e,()=>metricCache.clear());
// Chromium's PDF text emitter truncates unpositioned glyph progression in
// some embedded Korean faces while SVG keeps fractional advances. Derive the
// explicit PDF-representable anchors from the *shaped* native glyphs once.
// Do not split grapheme clusters, ligatures, RTL, arbitrarily installed faces
// or a native compatibility row that intentionally scales glyph outlines.
function pinHangulOrigins(svg){
 const pending=[];
 for(const t of svg.querySelectorAll('text.native-rich-svg-run,text.native-plain-svg-line,text.cell-ink-line')){
  const s=t.textContent;if(s.length<2||s.length>512||!/[가-힣]/u.test(s)||!/^[가-힣0-9 .,!?():·%]+$/u.test(s)||t.getAttribute('lengthAdjust')==='spacingAndGlyphs'||t.getAttribute('text-anchor')!=='start'||t.getNumberOfChars()!==s.length)continue;
  const face=richFirstFace(getComputedStyle(t).fontFamily);
  if(!['Pretendard','Malgun Gothic','맑은 고딕','Noto Sans KR','Noto Serif KR'].includes(face))continue;
  const xs=[];for(let i=0;i<s.length;i++)xs.push(Math.round(t.getStartPositionOfChar(i).x*64)/64);
  if(xs.every((x,i)=>Number.isFinite(x)&&(i===0||x>=xs[i-1])))pending.push([t,xs.join(' ')])
 }
 // Batch reads before writes: adding an anchor to a preceding line must not
 // trigger a layout flush for every subsequent glyph measurement.
 for(const [t,x] of pending){t.removeAttribute('textLength');t.removeAttribute('lengthAdjust');t.setAttribute('x',x)}
}
function exactPretendardCap(style){return /^\s*["']?Pretendard["']?(?:,|$)/.test(style.fontFamily)&&['400','500','600','700'].includes(style.fontWeight)?parseFloat(style.fontSize)*1448/2048:null}
export function baselineOffset(el){
 const s=getComputedStyle(el),fontSize=parseFloat(s.fontSize),lineHeight=parseFloat(s.lineHeight),key=[s.fontFamily,s.fontWeight,s.fontStyle,s.textRendering,fontSize,lineHeight].join('|');
 if(metricCache.has(key))return metricCache.get(key);if(!Number.isFinite(fontSize)||fontSize<=0)return 0;
 let p=document.createElement('div');Object.assign(p.style,{position:'fixed',left:'-99999px',visibility:'hidden',whiteSpace:'nowrap',fontFamily:s.fontFamily,fontWeight:s.fontWeight,fontStyle:s.fontStyle,textRendering:s.textRendering,fontSize:s.fontSize,lineHeight:s.lineHeight,padding:'0',margin:'0',border:'0',width:'auto',height:'auto'});
 let h=document.createElement('span');h.textContent='H';let mark=document.createElement('span');Object.assign(mark.style,{display:'inline-block',width:'0px',height:'0px',verticalAlign:'baseline'});p.append(h,mark);document.body.append(p);
 let baseline=mark.getBoundingClientRect().top-p.getBoundingClientRect().top;p.remove();let c=document.createElement('canvas').getContext('2d');c.font=[s.fontStyle,s.fontWeight,s.fontSize,s.fontFamily].join(' ');let cap=c.measureText('H').actualBoundingBoxAscent;if(!Number.isFinite(cap)||cap<=0||!Number.isFinite(baseline))return 0;
 let delta=.12*fontSize+cap-baseline;if(document.fonts?.status!=='loading')metricCache.set(key,delta);if(metricCache.size>512)metricCache.clear();return delta;
}
// Rich runs may exceed the base font. Measure the actual first line baseline,
 // rather than applying the base-font offset to a taller inline line box.
export function richBaselineOffset(el){
 const first=el.querySelector('.rich-run');if(!first)return baselineOffset(el);
 const root=getComputedStyle(el),probe=document.createElement('div');
 for(let k of ['fontFamily','fontWeight','fontStyle','fontSize','lineHeight','letterSpacing','whiteSpace','wordBreak','overflowWrap','lineBreak','textAlign','textRendering'])probe.style[k]=root[k];
 if(el.style.lineHeight)probe.style.lineHeight=el.style.lineHeight;
 Object.assign(probe.style,{position:'fixed',left:'-99999px',top:'0',visibility:'hidden',width:root.width,margin:'0',padding:'0',border:'0',boxSizing:'border-box'});
 probe.append(...Array.from(el.childNodes,n=>n.cloneNode(true)));document.body.append(probe);
 try{
  const runs=[...probe.querySelectorAll('.rich-run')],first=runs.find(r=>r.textContent.length);if(!first)return baselineOffset(el);
  const mark=document.createElement('span');Object.assign(mark.style,{display:'inline-block',width:'0px',height:'0px',verticalAlign:'baseline'});first.prepend(mark);
  const line=mark.getBoundingClientRect().top,actual=line-probe.getBoundingClientRect().top,c=document.createElement('canvas').getContext('2d');
  let target=0;
  for(const run of runs){const rects=[...run.getClientRects()];if(!rects.some(r=>r.top<=line+.5&&r.bottom>=line-.5))continue;const s=getComputedStyle(run),size=parseFloat(s.fontSize);c.font=[s.fontStyle,s.fontWeight,s.fontSize,s.fontFamily].join(' ');const cap=c.measureText('H').actualBoundingBoxAscent;if(Number.isFinite(cap)&&cap>0)target=Math.max(target,.12*parseFloat(root.fontSize)+cap)}
  return target>0&&Number.isFinite(actual)?target-actual:baselineOffset(el)
 }finally{probe.remove()}
}
// R54.5 export_work.h marks custom table text as cellInk 32. layout.rs
// centers each actual glyph box independently inside the native line band.
// Source x/y/h, GYO_CELL, font and wrapping remain unchanged.
const cellPlanCache=new Map();let cellPlanChars=0;
function clearCellPlans(){cellPlanCache.clear();cellPlanChars=0}
if(typeof document!=='undefined'&&document.fonts)for(let event of ['loading','loadingdone','loadingerror'])document.fonts.addEventListener(event,clearCellPlans);
function cachedCellPlan(key){const v=cellPlanCache.get(key);if(v){cellPlanCache.delete(key);cellPlanCache.set(key,v)}return v}
function rememberCellPlan(key,v){if(document.fonts?.status==='loading')return v;cellPlanCache.set(key,v);cellPlanChars+=key.length;while(cellPlanCache.size>1024||cellPlanChars>1000000){let k=cellPlanCache.keys().next().value;cellPlanChars-=k.length;cellPlanCache.delete(k)}return v}
function alignCellInk(el){
 if(el.childElementCount||!el.textContent.trim()||!el.isConnected)return false;
 const src=el.textContent,style=getComputedStyle(el),geometry=el.dataset.cellInkGeometry?.split(',').map(Number)||[];
 const [wMM,hMM,pt,step,globalX,globalY]=geometry;if(![wMM,hMM,pt,step].every(v=>Number.isFinite(v)&&v>0)||src.length>8192||src.includes('\t'))return false;
 // Canonical physical rows and actual font metrics are immutable across zoom.
 // Source, dimensions, wrap policy, and exact face/style distinguish cache keys.
 const unit=72/25.4,W=wMM*unit,H=hMM*unit,advance=pt*step,canon=96/72,measureScale=32;
 const cssSize=pt*canon,cssAdvance=advance*canon,letter=style.letterSpacing==='normal'?0:parseFloat(style.letterSpacing)/parseFloat(style.fontSize)*pt||0;
 const ns='http://www.w3.org/2000/svg',mk=t=>document.createElementNS(ns,t),align=style.textAlign==='center'?'middle':style.textAlign==='right'?'end':'start',x=align==='middle'?W/2:align==='end'?W:0;
 const key=JSON.stringify([src,wMM,hMM,pt,step,style.fontFamily,style.fontWeight,style.fontStyle,style.wordBreak,el.dataset.adaptiveMode,letter,'geometricPrecision']),font=line=>{line.setAttribute('font-size',String(pt));Object.assign(line.style,{fontFamily:style.fontFamily,fontWeight:style.fontWeight,fontStyle:style.fontStyle,letterSpacing:letter+'px',whiteSpace:'pre',textRendering:'geometricPrecision'})};
 let cached=cachedCellPlan(key);
 if(!cached){
  const probe=document.createElement('div'),ref=document.createElement('div'),ctx=document.createElement('canvas').getContext('2d'),holder=mk('svg');
  const common={position:'fixed',left:'-10000px',top:'0',visibility:'hidden',fontFamily:style.fontFamily,fontWeight:style.fontWeight,fontStyle:style.fontStyle,fontSize:cssSize+'px',lineHeight:cssAdvance+'px',letterSpacing:letter*canon+'px',margin:0,padding:0,border:0,boxSizing:'border-box',whiteSpace:'pre-wrap',wordBreak:style.wordBreak,overflowWrap:'anywhere',lineBreak:'strict',textRendering:'geometricPrecision'};
  Object.assign(probe.style,common,{width:W*canon+'px'});Object.assign(ref.style,common);probe.textContent=src;ref.textContent='H';holder.setAttribute('viewBox','0 0 1 1');holder.style.cssText='position:fixed;left:-10000px;top:0;width:1px;height:1px;visibility:hidden;overflow:visible';document.body.append(probe,ref,holder);
  try{
   const sw=chooseStructuredWrap(probe,src,el.dataset.adaptiveMode,richRangeBaseline,{tryHints:true});
   let rows=sw?sw.rows.map(q=>({...q,text:src.slice(q.start,q.end)})):wrapMetrics(probe).lines;if(!rows.length)return false;let range=document.createRange();range.selectNodeContents(ref.firstChild);let refTop=range.getBoundingClientRect().top-ref.getBoundingClientRect().top;
   ctx.font=[style.fontStyle,style.fontWeight,(pt*measureScale)+'px',style.fontFamily].join(' ');if('letterSpacing'in ctx)ctx.letterSpacing=letter*measureScale+'px';
   const node=probe.firstChild,pr=probe.getBoundingClientRect();
   let plans=rows.map(r=>{range.setStart(node,r.start);range.setEnd(node,r.end);let top=range.getBoundingClientRect().top-pr.top;let idx=sw?Math.max(0,Math.round((r.y-sw.rows[0].y)/cssAdvance))+(src.slice(0,sw.rows[0].start).match(/\n/g)||[]).length:Math.max(0,Math.round((top-refTop)/cssAdvance)),m=ctx.measureText(r.text.trim()),sample=mk('text');font(sample);sample.setAttribute('xml:space','preserve');sample.textContent=r.text;holder.append(sample);let width=sample.getComputedTextLength();sample.remove();return{start:r.start,end:r.end,idx,asc:m.actualBoundingBoxAscent/measureScale,desc:m.actualBoundingBoxDescent/measureScale,width}});
   let count=Math.max(...plans.map(r=>r.idx))+1,band=H-(count-1)*advance;if(!(band>0)||plans.some(q=>!Number.isFinite(q.asc)||!Number.isFinite(q.desc)||!Number.isFinite(q.width)))return false;
   cached=rememberCellPlan(key,Object.freeze(plans.map(v=>Object.freeze({...v,y:v.idx*advance+(band+v.asc-v.desc)/2}))));
  }finally{probe.remove();ref.remove();holder.remove()}
 }
 const svg=mk('svg');svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');svg.style.cssText='position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none';let at=0,model=[];
 const gap=t=>{if(t){let g=mk('text');g.style.display='none';g.textContent=t;svg.append(g)}};
 for(let v of cached){gap(src.slice(at,v.start));let line=mk('text');line.setAttribute('x',String(x));line.setAttribute('y',String(v.y));line.setAttribute('text-anchor',align);line.setAttribute('xml:space','preserve');line.setAttribute('fill','currentColor');line.setAttribute('stroke','none');line.setAttribute('class','cell-ink-line');font(line);line.textContent=src.slice(v.start,v.end);svg.append(line);model.push({start:v.start,end:v.end,idx:v.idx,x,y:v.y,asc:v.asc,desc:v.desc});at=v.end}
 gap(src.slice(at));
 // Quantize once to 1/64pt; cached geometry is never page-position dependent.
 if(Number.isFinite(globalX)&&Number.isFinite(globalY)){
  const fixed=v=>Math.round(v*64)/64,paintScale=parseFloat(style.fontSize)/pt,print=el.classList.contains('object'),parent=el.parentElement,pr=parent.getBoundingClientRect(),er=el.getBoundingClientRect();
  svg.setAttribute('viewBox','0 0 1 1');svg.setAttribute('class','cell-ink-sheet');svg.style.cssText='position:absolute;left:0;top:0;width:1px;height:1px;overflow:visible;pointer-events:none;transform-origin:0 0';svg.style.color=style.color;
  for(let [k,line]of [...svg.querySelectorAll('.cell-ink-line')].entries()){let v=model[k],width=cached[k].width,gx=fixed(globalX*unit+v.x-(align==='middle'?width/2:align==='end'?width:0)),gy=fixed(globalY*unit+v.y);line.setAttribute('text-anchor','start');line.setAttribute('x',String(gx));line.setAttribute('y',String(gy));v.globalX=gx;v.globalY=gy}
  if(print){svg.style.transform='scale('+canon+')';el.after(svg);let hidden=document.createElement('span');hidden.style.display='none';hidden.textContent=src;el.replaceChildren(hidden)}
  else{svg.style.transform='translate('+(-(er.left-pr.left))+'px,'+(-(er.top-pr.top))+'px) scale('+paintScale+')';el.replaceChildren(svg)}
 }else el.replaceChildren(svg);
 el.style.overflow='visible';el.dataset.nativeBaseline='1';el.dataset.cellInkApplied='1';pinHangulOrigins(svg);el.dataset.cellInkPlan=JSON.stringify(model);return true;
}
export function alignPlainNativeRows(el){
 if(!el.dataset.canonicalPlain||el.childElementCount||el.dataset.rich==='1'||el.dataset.cellInk==='1'||!el.textContent.trim()||!el.isConnected)return false;
 const meta=JSON.parse(el.dataset.canonicalPlain),style=getComputedStyle(el),actualFamily=style.fontFamily.split(',')[0].trim().replace(/^['"]|['"]$/g,'');if(exactPretendardCap(style)===null&&(!meta.explicitFont||actualFamily.toLocaleLowerCase()!==meta.explicitFont.toLocaleLowerCase())||(el.textContent.includes("\t")&&/[\u0590-\u08ff]/u.test(el.textContent)))return false;
 let plan=canonicalPlainLinePlan(el,meta);if(!plan)return false;
 let sx=1,sy=1,dx=0,dy=0;
 if(meta.screen){const paper=el.closest('.paper');if(!paper)return false;const page=paper.getBoundingClientRect(),box=el.getBoundingClientRect();sx=sy=parseFloat(style.fontSize)/(meta.pt*96/72);dx=-(box.left-page.left);dy=-(box.top-page.top)}
 const fixed=v=>Math.round(v*64)/64,shift=meta.screen?0:(meta.outputShift||0);if(!meta.screen){dx=-(meta.x+shift)*96/25.4;dy=-(meta.y+shift)*96/25.4}const ns='http://www.w3.org/2000/svg',mk=t=>document.createElementNS(ns,t),svg=mk('svg');svg.setAttribute('viewBox','0 0 1 1');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('class','native-plain-svg');svg.style.cssText='position:absolute;left:0;top:0;width:1px;height:1px;overflow:visible;pointer-events:none;transform-origin:0 0;color:'+style.color;svg.style.transform='translate('+dx+'px,'+dy+'px) scale('+(sx*96/72)+','+(sy*96/72)+')';
 let at=0;const gap=t=>{if(t){let h=mk('text');h.style.display='none';h.textContent=t;svg.append(h)}};
 for(let row of plan.rows){gap(plan.text.slice(at,row.start));let line=mk('text');line.setAttribute('class','native-plain-svg-line');if(meta.explicitFont)line.setAttribute('data-required-font',meta.explicitFont);line.setAttribute('x',String(fixed((meta.x+shift)*72/25.4+row.x*.75)));line.setAttribute('y',String(fixed((meta.y+shift)*72/25.4+row.y*.75)));line.setAttribute('font-size',String(meta.pt));line.setAttribute('text-anchor','start');line.setAttribute('xml:space','preserve');if(row.fitWidth){line.setAttribute('textLength',String(row.fitWidth*.75));line.setAttribute('lengthAdjust','spacingAndGlyphs')}line.setAttribute('fill','currentColor');line.setAttribute('stroke','none');Object.assign(line.style,{fontFamily:style.fontFamily,fontWeight:style.fontWeight,fontStyle:style.fontStyle,letterSpacing:el.style.letterSpacing||'normal',whiteSpace:'pre',textRendering:style.textRendering});line.textContent=row.text;svg.append(line);at=row.end}
 gap(plan.text.slice(at));if(svg.textContent!==plan.text)return false;el.replaceChildren(svg);pinHangulOrigins(svg);el.style.overflow='visible';el.dataset.nativeBaseline='1';el.dataset.nativePlainRows=String(plan.rows.length);if(plan.adaptive)el.dataset.selectiveKorean='1';el.dataset.canonicalPlan=JSON.stringify(plan.rows.map(row=>[row.start,row.end,row.idx,fixed(meta.x*72/25.4+row.x*.75),fixed(meta.y*72/25.4+row.y*.75)]));if(plan.tabs.length)el.dataset.canonicalTabPlan=JSON.stringify(plan.tabs.map(t=>[t.start,t.end,t.idx,fixed(meta.x*72/25.4+t.x1*.75),fixed(meta.x*72/25.4+t.x2*.75),fixed(meta.y*72/25.4+t.y*.75)]));return true;
}

// Common fixed physical rich DOM: preserve native flowing text, selectable markup,
// backgrounds, decoration and shaping; use a canonical 96dpi layout before zoom.
const richBaselineCache=new Map();
if(typeof document!=='undefined'&&document.fonts)for(const e of ['loading','loadingdone','loadingerror'])document.fonts.addEventListener(e,()=>richBaselineCache.clear());
function richRangeBaseline(style){
 const key=[style.fontFamily,style.fontSize,style.fontWeight,style.fontStyle,style.lineHeight,style.textRendering,window.devicePixelRatio].join('|');if(richBaselineCache.has(key))return richBaselineCache.get(key);

 let p=document.createElement('div'),t=document.createTextNode('H'),mark=document.createElement('span');Object.assign(p.style,{position:'fixed',left:'-99999px',top:'0',visibility:'hidden',whiteSpace:'pre',fontFamily:style.fontFamily,fontSize:style.fontSize,fontWeight:style.fontWeight,fontStyle:style.fontStyle,lineHeight:style.lineHeight,textRendering:style.textRendering,margin:'0',padding:'0',border:'0'});Object.assign(mark.style,{display:'inline-block',width:'0px',height:'0px',verticalAlign:'baseline'});p.append(t,mark);document.body.append(p);let range=document.createRange();range.selectNodeContents(t);let b=mark.getBoundingClientRect().top-range.getBoundingClientRect().top;p.remove();if(document.fonts?.status!=='loading')richBaselineCache.set(key,b);if(richBaselineCache.size>512)richBaselineCache.clear();return b;
}
function richPhysicalPlan(ink,meta,delta,src){
 const probe=ink.cloneNode(true);Object.assign(probe.style,{position:'fixed',left:'0px',top:'0px',visibility:'hidden',opacity:'1',transform:'none',pointerEvents:'none'});document.body.append(probe);try{
 const r=probe.getBoundingClientRect(),walker=document.createTreeWalker(probe,NodeFilter.SHOW_TEXT),range=document.createRange(),seg=new Intl.Segmenter('ko',{granularity:'grapheme'}),groups=[];let n,offset=0,last=null;
 while(n=walker.nextNode()){
  const style=getComputedStyle(n.parentElement),base=richRangeBaseline(style),format={face:richFirstFace(style.fontFamily),fontFamily:style.fontFamily,fontWeight:style.fontWeight,fontStyle:style.fontStyle,fontSize:parseFloat(style.fontSize)*.75,letterSpacing:style.letterSpacing==='normal'?'normal':parseFloat(style.letterSpacing)*.75+'px',fill:style.color,background:style.backgroundColor,textDecoration:style.textDecorationLine,textRendering:style.textRendering};
  for(const g of seg.segment(n.data)){let a=offset+g.index,b=a+g.segment.length;range.setStart(n,g.index);range.setEnd(n,g.index+g.segment.length);let q=range.getBoundingClientRect();
   if(!q.width||!q.height||g.segment.includes('\n')){last=null;continue}
   let x=(q.left-r.left)*.75,y=(q.top-r.top+base+delta)*.75,top=(q.top-r.top+delta)*.75,w=q.width*.75,h=q.height*.75;let chunk=/[A-Za-z]/.test(n.data)?(/^[A-Za-z\p{Mark}]+$/u.test(g.segment)?'latin':/^[\uac00-\ud7a3]+$/u.test(g.segment)?'hangul':'single'):'whole';
   if(last&&last.node===n&&last.end===a&&last.chunk===chunk&&chunk!=='single'&&Math.abs(last.y-y)<.015){last.end=b;last.width=x+w-last.x;last.h=Math.max(h,last.h)}
   else{last={node:n,start:a,end:b,x,y,top,width:w,h,format,chunk};groups.push(last)}
  }offset+=n.length;last=null;
 }
 if(!groups.length||groups.some(g=>!Number.isFinite(g.x+g.y+g.width+g.h)))return null;
 return groups.map(({node,...g})=>g);
 }finally{probe.remove()}
}
function richVectorOutput(el,wrap,ink,plan,m,src,er,pr,ratio){
 const ns='http://www.w3.org/2000/svg',mk=t=>document.createElementNS(ns,t),svg=mk('svg'),fixed=v=>Math.round(v*64)/64,shift=m.outputShift||0,ox=fixed((m.x+shift)*72/25.4),oy=fixed((m.y+shift)*72/25.4),gx=v=>fixed(ox+v),gy=v=>fixed(oy+v);
 svg.setAttribute('viewBox','0 0 1 1');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('class','native-rich-svg');svg.setAttribute('aria-hidden','true');svg.style.cssText='position:absolute;left:0;top:0;width:1px;height:1px;overflow:visible;pointer-events:none;user-select:none;transform-origin:0 0;transform:'+(m.screen?'scale('+(ratio*96/72)+')':'translate('+(-(er.left-pr.left))+'px,'+(-(er.top-pr.top))+'px) scale(1.3333333333333333)');
 let at=0;const gap=t=>{if(t){let h=mk('text');h.style.display='none';h.textContent=t;svg.append(h)}};
 for(const row of plan){
  gap(src.slice(at,row.start));const f=row.format;
  if(f.background!=='rgba(0, 0, 0, 0)'&&f.background!=='transparent'){let bg=mk('rect');bg.setAttribute('x',String(gx(row.x)));bg.setAttribute('y',String(gy(row.top)));bg.setAttribute('width',String(row.width));bg.setAttribute('height',String(row.h));bg.setAttribute('fill',f.background);svg.append(bg)}
  let line=mk('text');line.setAttribute('class','native-rich-svg-run');line.setAttribute('x',String(gx(row.x)));line.setAttribute('y',String(gy(row.y)));line.setAttribute('font-size',String(f.fontSize));line.setAttribute('textLength',String(row.width));line.setAttribute('lengthAdjust','spacing');line.setAttribute('text-anchor','start');line.setAttribute('xml:space','preserve');line.setAttribute('fill',f.fill);line.setAttribute('stroke','none');Object.assign(line.style,{fontFamily:f.fontFamily,fontWeight:f.fontWeight,fontStyle:f.fontStyle,letterSpacing:f.letterSpacing,textDecoration:f.textDecoration,whiteSpace:'pre',textRendering:f.textRendering});line.textContent=src.slice(row.start,row.end);if(line.textContent.trim()&&f.face)line.setAttribute('data-required-font',f.face);svg.append(line);at=row.end;
 }
 gap(src.slice(at));if(svg.textContent!==src)return false;
 if(m.screen){svg.style.willChange='transform';svg.style.backfaceVisibility='hidden';svg.dataset.richVisualFor=el.dataset.index||'';el.after(svg);el._canonicalRichSvg=svg;ink.style.opacity='1';ink.classList.add('canonical-rich-editor-overlay')}else wrap.replaceChildren(svg);pinHangulOrigins(svg);el.dataset.canonicalRichVector='1';return true;
}

function richFirstFace(family){
 const m=String(family).match(/^\s*(?:"([^"]+)"|'([^']+)'|([^,]+))/);
 return (m?.[1]||m?.[2]||m?.[3]||'').trim()
}
function richFaceEligible(style,requested){
 const face=richFirstFace(style.fontFamily);
 return !!face&&face.toLowerCase()===String(requested||face).trim().toLowerCase()&&Number.isFinite(parseFloat(style.fontSize))&&parseFloat(style.fontSize)>0&&/^(?:[1-9]00)$/.test(style.fontWeight)&&['normal','italic','oblique'].includes(style.fontStyle)
}
function alignRichCanonical(el){
 if(!el.dataset.canonicalRich||el.dataset.rich!=='1'||el.dataset.cellInk==='1'||!el.isConnected||el.querySelector('a')||!el.textContent.trim())return false;
 const m=JSON.parse(el.dataset.canonicalRich),s=getComputedStyle(el),unit=96/25.4;
 if(!richFaceEligible(s,m.face||'Pretendard')||/\p{Extended_Pictographic}|[\u0590-\u08ff\t]/u.test(el.textContent))return false;
 if([...el.querySelectorAll('.rich-run')].some(n=>!richFaceEligible(getComputedStyle(n),n.style.fontFamily?richFirstFace(n.style.fontFamily):m.face||'Pretendard')))return false;
 const page=el.closest(m.screen?'.paper':'.sheet');if(!page)return false;
 let ratio=m.screen?(m.zoom||parseFloat(s.fontSize)/(m.pt*96/72)):1;if(!(ratio>0))return false;
 const src=el.textContent,er=el.getBoundingClientRect(),pr=page.getBoundingClientRect(),shift=m.screen?0:(m.outputShift||0),fixed=v=>Math.round(v*64)/64;
 let wrap=document.createElement('div'),ink=document.createElement('div');wrap.className='baseline-clip';ink.className='baseline-ink canonical-rich-ink';
 wrap.style.cssText='position:absolute;inset:0;overflow:visible;clip-path:inset(-2px -2px 0 -2px);pointer-events:none';
 Object.assign(ink.style,{position:'absolute',left:'0px',top:'0px',width:m.w*unit+'px',height:'auto',minHeight:'0',fontSize:m.pt*96/72+'px',fontFamily:s.fontFamily,fontWeight:s.fontWeight,fontStyle:s.fontStyle,color:el.style.color||s.color,textRendering:'geometricPrecision',lineHeight:el.style.lineHeight||String(m.step),letterSpacing:el.style.letterSpacing||(s.letterSpacing==='normal'?'normal':parseFloat(s.letterSpacing)/ratio+'px'),whiteSpace:s.whiteSpace,wordBreak:s.wordBreak,overflowWrap:s.overflowWrap,lineBreak:s.lineBreak,textAlign:s.textAlign,margin:'0',padding:'0',border:'0',boxSizing:'border-box',transformOrigin:'0 0'});
 for(const node of [...el.childNodes]){
  if(node.nodeType!==1){ink.append(node);continue}
  const explicit=node.style.fontSize?Math.round(parseFloat(getComputedStyle(node).fontSize)/ratio*75)/75:null;
  if(explicit!==null)node.style.fontSize=explicit+'px';
  // Match HTML/PDF line-separated spans while preserving original UTF16 text.
  if(node.classList.contains('rich-run')&&node.textContent.includes('\n')){
   let rows=node.textContent.split('\n');for(let k=0;k<rows.length;k++){if(k)ink.append(document.createTextNode('\n'));if(rows[k]){let v=node.cloneNode(false);v.textContent=rows[k];ink.append(v)}}node.remove()
  }else ink.append(node)
 }
 if(ink.textContent!==src)throw Error('canonical rich source mismatch');
 wrap.append(ink);el.replaceChildren(wrap);el.style.overflow='visible';
 chooseStructuredWrap(ink,src,m.wrapMode,richRangeBaseline,{paint:true,tryHints:true});
 let delta=richBaselineOffset(ink),plan=richPhysicalPlan(ink,m,delta,src),dx=fixed((m.x+shift)*72/25.4)*96/72*ratio-(er.left-pr.left),dy=fixed((m.y+shift)*72/25.4)*96/72*ratio-(er.top-pr.top)+delta*ratio;
 // Common scaled CSS retains editable text nodes and complete shaping.
 ink.style.transform='translate('+dx+'px,'+dy+'px) scale('+ratio+')';
 wrap.style.clipPath='inset('+Math.min(-2,delta*ratio-2)+'px -2px 0 -2px)';
 if(plan){el.dataset.canonicalRichPlan=JSON.stringify(plan.map(({start,end,x,y})=>[start,end,x,y]));if(plan.every(g=>g.top+g.h<=m.h*72/25.4+.05))richVectorOutput(el,wrap,ink,plan,m,src,er,pr,ratio)}el.dataset.nativeBaseline='1';el.dataset.canonicalRichApplied='1';el.dataset.canonicalRichRatio=String(ratio);el.dataset.baselineOffset=String(delta*ratio);return true;
}

export function alignNativeBaseline(el){
 if(!el.textContent||el.querySelector('textarea')||el.dataset.nativeBaseline==='1')return 0;
 if(el.dataset.cellInk==='1'&&alignCellInk(el))return 0;
 if(alignPlainNativeRows(el))return 0;
 if(alignRichCanonical(el))return 0;
 const delta=el.dataset.rich==='1'?richBaselineOffset(el):baselineOffset(el),text=el.textContent,wrap=document.createElement('div'),ink=document.createElement('div');
 wrap.className='baseline-clip';ink.className='baseline-ink';wrap.style.cssText='position:absolute;inset:0;white-space:inherit;overflow:visible;clip-path:inset('+Math.min(-2,delta-2)+'px -2px 0 -2px);pointer-events:none';
 ink.style.cssText='position:relative;top:'+delta+'px;white-space:inherit;line-height:inherit';ink.append(...Array.from(el.childNodes));wrap.append(ink);el.replaceChildren(wrap);el.style.overflow='visible';el.dataset.nativeBaseline='1';el.dataset.baselineOffset=String(delta);return delta;
}

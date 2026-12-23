import {wrapMetrics,canonicalPlainLinePlan} from './korean-wrap.mjs';
const metricCache=new Map();
function exactPretendardCap(style){return /^\s*["']?Pretendard["']?(?:,|$)/.test(style.fontFamily)&&['400','500','600','700'].includes(style.fontWeight)?parseFloat(style.fontSize)*1448/2048:null}
export function baselineOffset(el){
 const s=getComputedStyle(el),fontSize=parseFloat(s.fontSize),lineHeight=parseFloat(s.lineHeight),key=[s.fontFamily,s.fontWeight,s.fontStyle,s.textRendering,fontSize,lineHeight].join('|');
 if(metricCache.has(key))return metricCache.get(key);if(!Number.isFinite(fontSize)||fontSize<=0)return 0;
 let p=document.createElement('div');Object.assign(p.style,{position:'fixed',left:'-99999px',visibility:'hidden',whiteSpace:'nowrap',fontFamily:s.fontFamily,fontWeight:s.fontWeight,fontStyle:s.fontStyle,textRendering:s.textRendering,fontSize:s.fontSize,lineHeight:s.lineHeight,padding:'0',margin:'0',border:'0',width:'auto',height:'auto'});
 let h=document.createElement('span');h.textContent='H';let mark=document.createElement('span');Object.assign(mark.style,{display:'inline-block',width:'0px',height:'0px',verticalAlign:'baseline'});p.append(h,mark);document.body.append(p);
 let baseline=mark.getBoundingClientRect().top-p.getBoundingClientRect().top;p.remove();let c=document.createElement('canvas').getContext('2d');c.font=[s.fontStyle,s.fontWeight,s.fontSize,s.fontFamily].join(' ');let cap=c.measureText('H').actualBoundingBoxAscent;if(!Number.isFinite(cap)||cap<=0||!Number.isFinite(baseline))return 0;
 let delta=.12*fontSize+cap-baseline;metricCache.set(key,delta);if(metricCache.size>512)metricCache.clear();return delta;
}
// Rich runs may exceed the base font. Measure the actual first line baseline,
 // rather than applying the base-font offset to a taller inline line box.
export function richBaselineOffset(el){
 const first=el.querySelector('.rich-run');if(!first)return baselineOffset(el);
 const root=getComputedStyle(el),probe=document.createElement('div');
 for(let k of ['fontFamily','fontWeight','fontStyle','fontSize','lineHeight','letterSpacing','whiteSpace','wordBreak','overflowWrap','lineBreak','textAlign'])probe.style[k]=root[k];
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
 const key=JSON.stringify([src,wMM,hMM,pt,step,style.fontFamily,style.fontWeight,style.fontStyle,style.wordBreak,letter,'geometricPrecision']),font=line=>{line.setAttribute('font-size',String(pt));Object.assign(line.style,{fontFamily:style.fontFamily,fontWeight:style.fontWeight,fontStyle:style.fontStyle,letterSpacing:letter+'px',whiteSpace:'pre',textRendering:'geometricPrecision'})};
 let cached=cachedCellPlan(key);
 if(!cached){
  const probe=document.createElement('div'),ref=document.createElement('div'),ctx=document.createElement('canvas').getContext('2d'),holder=mk('svg');
  const common={position:'fixed',left:'-10000px',top:'0',visibility:'hidden',fontFamily:style.fontFamily,fontWeight:style.fontWeight,fontStyle:style.fontStyle,fontSize:cssSize+'px',lineHeight:cssAdvance+'px',letterSpacing:letter*canon+'px',margin:0,padding:0,border:0,boxSizing:'border-box',whiteSpace:'pre-wrap',wordBreak:style.wordBreak,overflowWrap:'anywhere',lineBreak:'strict',textRendering:'geometricPrecision'};
  Object.assign(probe.style,common,{width:W*canon+'px'});Object.assign(ref.style,common);probe.textContent=src;ref.textContent='H';holder.setAttribute('viewBox','0 0 1 1');holder.style.cssText='position:fixed;left:-10000px;top:0;width:1px;height:1px;visibility:hidden;overflow:visible';document.body.append(probe,ref,holder);
  try{
   let rows=wrapMetrics(probe).lines;if(!rows.length)return false;let range=document.createRange();range.selectNodeContents(ref.firstChild);let refTop=range.getBoundingClientRect().top-ref.getBoundingClientRect().top;
   ctx.font=[style.fontStyle,style.fontWeight,(pt*measureScale)+'px',style.fontFamily].join(' ');if('letterSpacing'in ctx)ctx.letterSpacing=letter*measureScale+'px';
   const node=probe.firstChild,pr=probe.getBoundingClientRect();
   let plans=rows.map(r=>{range.setStart(node,r.start);range.setEnd(node,r.end);let top=range.getBoundingClientRect().top-pr.top;let idx=Math.max(0,Math.round((top-refTop)/cssAdvance)),m=ctx.measureText(r.text.trim()),sample=mk('text');font(sample);sample.setAttribute('xml:space','preserve');sample.textContent=r.text;holder.append(sample);let width=sample.getComputedTextLength();sample.remove();return{start:r.start,end:r.end,idx,asc:m.actualBoundingBoxAscent/measureScale,desc:m.actualBoundingBoxDescent/measureScale,width}});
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
 el.style.overflow='visible';el.dataset.nativeBaseline='1';el.dataset.cellInkApplied='1';el.dataset.cellInkPlan=JSON.stringify(model);return true;
}
function alignPlainNativeRows(el){
 if(!el.dataset.canonicalPlain||el.childElementCount||el.dataset.rich==='1'||el.dataset.cellInk==='1'||!el.textContent.trim()||!el.isConnected)return false;
 const meta=JSON.parse(el.dataset.canonicalPlain),style=getComputedStyle(el);if(exactPretendardCap(style)===null||/\p{Extended_Pictographic}|[\u0590-\u08ff\t]/u.test(el.textContent))return false;
 let plan=canonicalPlainLinePlan(el,meta);if(!plan)return false;
 let sx=1,sy=1,dx=0,dy=0;
 if(meta.screen){const paper=el.closest('.paper');if(!paper)return false;const page=paper.getBoundingClientRect(),box=el.getBoundingClientRect();sx=sy=parseFloat(style.fontSize)/(meta.pt*96/72);dx=-(box.left-page.left);dy=-(box.top-page.top)}
 const fixed=v=>Math.round(v*64)/64,shift=meta.screen?0:(meta.outputShift||0);if(!meta.screen){dx=-(meta.x+shift)*96/25.4;dy=-(meta.y+shift)*96/25.4}const ns='http://www.w3.org/2000/svg',mk=t=>document.createElementNS(ns,t),svg=mk('svg');svg.setAttribute('viewBox','0 0 1 1');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('class','native-plain-svg');svg.style.cssText='position:absolute;left:0;top:0;width:1px;height:1px;overflow:visible;pointer-events:none;transform-origin:0 0;color:'+style.color;svg.style.transform='translate('+dx+'px,'+dy+'px) scale('+(sx*96/72)+','+(sy*96/72)+')';
 let at=0;const gap=t=>{if(t){let h=mk('text');h.style.display='none';h.textContent=t;svg.append(h)}};
 for(let row of plan.rows){gap(plan.text.slice(at,row.start));let line=mk('text');line.setAttribute('class','native-plain-svg-line');line.setAttribute('x',String(fixed((meta.x+shift)*72/25.4+row.x*.75)));line.setAttribute('y',String(fixed((meta.y+shift)*72/25.4+row.y*.75)));line.setAttribute('font-size',String(meta.pt));line.setAttribute('text-anchor','start');line.setAttribute('xml:space','preserve');line.setAttribute('fill','currentColor');line.setAttribute('stroke','none');Object.assign(line.style,{fontFamily:style.fontFamily,fontWeight:style.fontWeight,fontStyle:style.fontStyle,letterSpacing:el.style.letterSpacing||'normal',whiteSpace:'pre',textRendering:style.textRendering});line.textContent=row.text;svg.append(line);at=row.end}
 gap(plan.text.slice(at));if(svg.textContent!==plan.text)return false;el.replaceChildren(svg);el.style.overflow='visible';el.dataset.nativeBaseline='1';el.dataset.nativePlainRows=String(plan.rows.length);el.dataset.canonicalPlan=JSON.stringify(plan.rows.map(row=>[row.start,row.end,row.idx,fixed(meta.x*72/25.4+row.x*.75),fixed(meta.y*72/25.4+row.y*.75)]));return true;
}

export function alignNativeBaseline(el){
 if(!el.textContent||el.querySelector('textarea')||el.dataset.nativeBaseline==='1')return 0;
 if(el.dataset.cellInk==='1'&&alignCellInk(el))return 0;
 if(alignPlainNativeRows(el))return 0;
 const delta=el.dataset.rich==='1'?richBaselineOffset(el):baselineOffset(el),text=el.textContent,wrap=document.createElement('div'),ink=document.createElement('div');
 wrap.className='baseline-clip';ink.className='baseline-ink';wrap.style.cssText='position:absolute;inset:0;white-space:inherit;overflow:visible;clip-path:inset('+Math.min(-2,delta-2)+'px -2px 0 -2px);pointer-events:none';
 ink.style.cssText='position:relative;top:'+delta+'px;white-space:inherit;line-height:inherit';ink.append(...Array.from(el.childNodes));wrap.append(ink);el.replaceChildren(wrap);el.style.overflow='visible';el.dataset.nativeBaseline='1';el.dataset.baselineOffset=String(delta);return delta;
}

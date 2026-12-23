import {wrapMetrics} from './korean-wrap.mjs';
const metricCache=new Map();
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
function alignCellInk(el){
 if(el.childElementCount||!el.textContent.trim()||!el.isConnected)return false;
 const src=el.textContent,node=el.firstChild,style=getComputedStyle(el),size=parseFloat(style.fontSize),advance=parseFloat(style.lineHeight),height=parseFloat(style.height);
 if(!(size>0&&advance>0&&height>0)||src.length>8192)return false;
 let rows=wrapMetrics(el).lines;if(!rows.length)return false;
 let ref=document.createElement('div'),mark=document.createElement('span'),ctx=document.createElement('canvas').getContext('2d');
 Object.assign(ref.style,{position:'fixed',left:'-10000px',top:'0',visibility:'hidden',fontFamily:style.fontFamily,fontWeight:style.fontWeight,fontStyle:style.fontStyle,fontSize:style.fontSize,lineHeight:style.lineHeight,whiteSpace:'pre',padding:0,border:0,margin:0});ref.textContent='H';Object.assign(mark.style,{display:'inline-block',width:'0px',height:'0px',verticalAlign:'baseline'});ref.append(mark);document.body.append(ref);
 try{
  ctx.font=[style.fontStyle,style.fontWeight,style.fontSize,style.fontFamily].join(' ');let range=document.createRange();range.selectNodeContents(ref.firstChild);let refTop=range.getBoundingClientRect().top,baseline=mark.getBoundingClientRect().top-ref.getBoundingClientRect().top;
  const plan=rows.map(r=>{range.setStart(node,r.start);range.setEnd(node,r.end);let top=range.getBoundingClientRect().top-el.getBoundingClientRect().top;let idx=Math.max(0,Math.round((top-(refTop-ref.getBoundingClientRect().top))/advance));let m=ctx.measureText(r.text.trim());return {r,idx,asc:m.actualBoundingBoxAscent,desc:m.actualBoundingBoxDescent}});
  const maxIndex=Math.max(...plan.map(r=>r.idx)),band=height-maxIndex*advance;if(!(band>0)||plan.some(q=>!Number.isFinite(q.asc)||!Number.isFinite(q.desc)))return false;
  let wrap=document.createElement('div');wrap.className='baseline-clip';wrap.style.cssText='position:absolute;inset:0;overflow:visible;pointer-events:none';let at=0;
  const gap=t=>{if(t){let h=document.createElement('span');h.style.display='none';h.textContent=t;wrap.append(h)}};
  for(let {r,idx,asc,desc} of plan){gap(src.slice(at,r.start));let line=document.createElement('span');line.className='cell-ink-line';let y=idx*advance+(band-asc-desc)/2+asc-baseline;Object.assign(line.style,{position:'absolute',left:'0',width:'100%',top:y+'px',whiteSpace:'pre',lineHeight:'inherit',textAlign:'inherit'});line.textContent=r.text;wrap.append(line);at=r.end}
  gap(src.slice(at));el.replaceChildren(wrap);el.style.overflow='visible';el.dataset.nativeBaseline='1';el.dataset.cellInkApplied='1';return true;
 }finally{ref.remove()}
}
export function alignNativeBaseline(el){
 if(!el.textContent||el.querySelector('textarea')||el.dataset.nativeBaseline==='1')return 0;
 if(el.dataset.cellInk==='1'&&alignCellInk(el))return 0;
 const delta=el.dataset.rich==='1'?richBaselineOffset(el):baselineOffset(el),text=el.textContent,wrap=document.createElement('div'),ink=document.createElement('div');
 wrap.className='baseline-clip';ink.className='baseline-ink';wrap.style.cssText='position:absolute;inset:0;white-space:inherit;overflow:visible;clip-path:inset('+Math.min(-2,delta-2)+'px -2px 0 -2px);pointer-events:none';
 ink.style.cssText='position:relative;top:'+delta+'px;white-space:inherit;line-height:inherit';ink.append(...Array.from(el.childNodes));wrap.append(ink);el.replaceChildren(wrap);el.style.overflow='visible';el.dataset.nativeBaseline='1';el.dataset.baselineOffset=String(delta);return delta;
}

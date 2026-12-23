const metricCache=new Map();
export function baselineOffset(el){
 const s=getComputedStyle(el),fontSize=parseFloat(s.fontSize),lineHeight=parseFloat(s.lineHeight),key=[s.fontFamily,s.fontWeight,s.fontStyle,fontSize,lineHeight].join('|');
 if(metricCache.has(key))return metricCache.get(key);if(!Number.isFinite(fontSize)||fontSize<=0)return 0;
 let p=document.createElement('div');Object.assign(p.style,{position:'fixed',left:'-99999px',visibility:'hidden',whiteSpace:'nowrap',fontFamily:s.fontFamily,fontWeight:s.fontWeight,fontStyle:s.fontStyle,fontSize:s.fontSize,lineHeight:s.lineHeight,padding:'0',margin:'0',border:'0',width:'auto',height:'auto'});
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
export function alignNativeBaseline(el){
 if(!el.textContent||el.querySelector('textarea')||el.dataset.nativeBaseline==='1')return 0;
 const delta=el.dataset.rich==='1'?richBaselineOffset(el):baselineOffset(el),text=el.textContent,wrap=document.createElement('div'),ink=document.createElement('div');
 wrap.className='baseline-clip';ink.className='baseline-ink';wrap.style.cssText='position:absolute;inset:0;white-space:inherit;overflow:visible;clip-path:inset('+Math.min(-2,delta-2)+'px -2px 0 -2px);pointer-events:none';
 ink.style.cssText='position:relative;top:'+delta+'px;white-space:inherit;line-height:inherit';ink.append(...Array.from(el.childNodes));wrap.append(ink);el.replaceChildren(wrap);el.style.overflow='visible';el.dataset.nativeBaseline='1';el.dataset.baselineOffset=String(delta);return delta;
}

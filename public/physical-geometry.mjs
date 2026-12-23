// Shared physical render model. Original GYO decimal geometry remains unchanged.
// Screen and print use one frame and vector attribute construction; rendering/serialization
// may represent the final rational mm→CSS/PDF transform in floating point.
// Existing PDF CSS serialization uses five decimal mm digits. Share that exact
// render grid with the screen; preserve original source decimals and vector-local geometry.
export const canonicalRenderMM=v=>Number(Number(v).toFixed(5));
export function physicalFrame(e,{pad=0,shift=0}={}){
 const w=Math.max(.1,e.w),h=Math.max(.1,e.h),q=canonicalRenderMM;
 return{x:q(q(e.x)-pad+shift),y:q(q(e.y)-pad+shift),w:q(q(w)+pad*2),h:q(q(h)+pad*2),viewBox:[-pad,-pad,w+2*pad,h+2*pad],source:{x:e.x,y:e.y,w:e.w,h:e.h}};
}
export function nativeVectorGeometry(e){
 const w=Math.max(.1,e.w),h=Math.max(.1,e.h),lineW=(e.kind===3||e.kind===4)?Math.max(0,e.w):w,lineH=(e.kind===3||e.kind===4)?Math.max(0,e.h):h;
 const x1=e.align&1?lineW:0,x2=e.align&1?0:lineW,y1=e.align&2?lineH:0,y2=e.align&2?0:lineH,shapes=[],add=(tag,attrs)=>shapes.push({tag,attrs});
 if(e.kind===1||e.kind===6)add('rect',{x:0,y:0,width:w,height:h,rx:e.kind===6?Math.min(w,h,5)/2:0});
 if(e.kind===2)add('ellipse',{cx:w/2,cy:h/2,rx:w/2,ry:h/2});
 if(e.kind===3||e.kind===4){add('line',{x1,y1,x2,y2,...(e.align&4?{'stroke-dasharray':'.76 .73'}:{})});if(e.kind===4){let a=Math.atan2(y2-y1,x2-x1);for(let b of [-.44,.44])add('line',{x1:x2,y1:y2,x2:canonicalRenderMM(x2-1.35*Math.cos(a+b)),y2:canonicalRenderMM(y2-1.35*Math.sin(a+b))})}}
 if(e.kind===7)add('polygon',{points:x1+','+y1+' '+x2+','+y1+' '+x1+','+y2});
 if(e.kind===8){let t=(/^[MLCZ]\s/.test(e.text)?e.text:e.data).trim().split(/\s+/),d='',p=0;while(p<t.length){let c=t[p++],n={M:2,L:2,C:6,Z:0}[c];if(n===undefined||p+n>t.length)break;let a=t.slice(p,p+n).map(Number);if(a.some(v=>!Number.isFinite(v)))break;d+=c+' '+a.map((v,i)=>v*(i%2?h:w)/1000).join(' ')+' ';p+=n}add('path',{d})}
 return{w,h,shapes};
}

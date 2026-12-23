import {shapes} from './shapes-catalog.mjs';
import {dimensions,makeItem,newGroup,tailInfo} from './gyo.mjs';
export {shapes}; const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),round=Math.round;
const spec=id=>shapes.find(s=>s.id===id);
const finite=a=>a.every(Number.isFinite);
function pathEnvelope(points,bounds){
 let x0=Math.min(...points.map(p=>p.x)),x1=Math.max(...points.map(p=>p.x)),y0=Math.min(...points.map(p=>p.y)),y1=Math.max(...points.map(p=>p.y));
 const minAxis=(lo,hi,limit)=>{let d=Math.max(0,.25-(hi-lo));lo=Math.max(0,lo-.5*d);hi=Math.min(limit,Math.max(hi,lo+.25));lo=Math.max(0,Math.min(lo,hi-.25));return [lo,hi];};
 [x0,x1]=minAxis(x0,x1,bounds.w);[y0,y1]=minAxis(y0,y1,bounds.h);
 return {x:x0,y:y0,w:x1-x0,h:y1-y0,text:points.map(p=>p.op+' '+clamp(round((p.x-x0)*1000/(x1-x0)),0,1000)+' '+clamp(round((p.y-y0)*1000/(y1-y0)),0,1000)).join(' ')};
}
function openPath(id,a,b,bounds){const place=(x,y,op)=>({x:clamp(x,0,bounds.w),y:clamp(y,0,bounds.h),op}),len=Math.hypot(b.x-a.x,b.y-a.y);let points=[place(a.x,a.y,'M'),place(b.x,b.y,'L')];
 if(id!==4330&&len>.1){let dx=(b.x-a.x)/len,dy=(b.y-a.y)/len,depth=Math.min(5,len*.32),spread=depth*.49;
 const tip=(p,vx,vy)=>points.push(place(p.x-vx*depth-vy*spread,p.y-vy*depth+vx*spread,'M'),place(p.x,p.y,'L'),place(p.x-vx*depth+vy*spread,p.y-vy*depth-vx*spread,'L')); tip(b,dx,dy);if(id===4332)tip(a,-dx,-dy);}
 return pathEnvelope(points,bounds);
}
export function fillOpacity(e){return e.kind===8&&(e.align&~0x1ff)===0x434c00&&(e.align&0xff)<=100?e.align&0xff:100;}
export function fillStyle(opacity=100,explicit=false){if(!Number.isInteger(opacity)||opacity<0||opacity>100)throw Error('opacity 0-100');return opacity===100&&!explicit?0:0x434c00|(explicit?0x100:0)|opacity;}
export function candidate(doc,page,id,start,end,{pxPerMM=4,deviceScale=1}={}){
 let s=spec(id);if(!s||!Number.isInteger(page)||page<0||page>=doc.pages||!finite([start.x,start.y,end.x,end.y,pxPerMM,deviceScale])||pxPerMM<=0||deviceScale<=0)return null;
 const p=dimensions(doc,page),a={x:clamp(start.x,0,p.w),y:clamp(start.y,0,p.h)},b={x:clamp(end.x,0,p.w),y:clamp(end.y,0,p.h)},w=Math.abs(b.x-a.x),h=Math.abs(b.y-a.y),txt=id===4333;
 if(s.line){if(Math.hypot(w,h)<2||Math.hypot(w,h)*pxPerMM<5*deviceScale)return null;}else if(w<2||h<(txt?6.5:2)||w*pxPerMM<4*deviceScale||h*pxPerMM<4*deviceScale)return null;
 let e=makeItem({page,x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w,h,data:'basic-shape:'+id,kind:txt?0:8,bold:0,align:0,stroke:txt?.55:1.15,fg:txt?0x263238:0x235b54,bg:txt||s.line?-1:0xe8f4ef,text:txt?'':s.path});
 if(s.line)Object.assign(e,openPath(id,a,b,p));return e;
}
export function insertShape(doc,page,id,start,end,options={}){
 const e=candidate(doc,page,id,start,end,options);if(!e)return null;const d=structuredClone(doc),i=d.items.length;if(i>=100000)throw Error('object capacity');e.group=newGroup(d);if(e.group>2000000000)throw Error('group capacity');d.items.push(e);d.tail+='\nGYO_SIZED '+i+'\n';if(id===4333)d.tail+='GYO_KWORD '+i+'\n';d.meta=tailInfo(d.tail);return {doc:d,selection:[i],editText:id===4333};
}
export function styleShape(doc,i,{fg,bg,stroke,opacity,explicit=false}={}){let d=structuredClone(doc),e=d.items[i];if(!e||!/^basic-shape:\d+$/.test(e.data)||e.kind!==8)throw Error('shape required');if(fg!==undefined){if(!Number.isInteger(fg)||fg< -1||fg>0xffffff)throw Error('stroke color');e.fg=fg;}if(bg!==undefined){if(!Number.isInteger(bg)||bg< -1||bg>0xffffff)throw Error('fill color');e.bg=bg;}if(stroke!==undefined){if(!Number.isFinite(stroke)||stroke<=0||stroke>100)throw Error('stroke width');e.stroke=stroke;}if(opacity!==undefined)e.align=fillStyle(opacity,explicit);return {doc:d,selection:[i]};}
// Deterministic non-live path rotation: convert all Bézier/control points to mm then rotate about bbox centre, recompute envelope. Native R54.5 has no arbitrary retained angle property; do not claim linked rotation for text/images.
export function rotatePath(doc,i,degrees){let d=structuredClone(doc),e=d.items[i];if(!e||e.kind!==8||!/^basic-shape:\d+$/.test(e.data)||!Number.isFinite(degrees))throw Error('editable basic vector path required');
 let a=e.text.trim().split(/\s+/),j=0,segments=[],pts=[],cx=e.x+e.w/2,cy=e.y+e.h/2,theta=degrees*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta),p=dimensions(d,e.page);
 while(j<a.length){let op=a[j++],n={M:2,L:2,C:6,Z:0}[op];if(n===undefined||j+n>a.length)throw Error('path');let xy=[];for(let k=0;k<n;k+=2){let x=e.x+e.w*(+a[j+k])/1000-cx,y=e.y+e.h*(+a[j+k+1])/1000-cy;let q={x:cx+c*x-s*y,y:cy+s*x+c*y};if(!finite([q.x,q.y])||q.x<0||q.y<0||q.x>p.w||q.y>p.h)throw Error('rotated bounds');pts.push(q);xy.push(q);}segments.push({op,xy});j+=n;}
 let minx=Math.min(...pts.map(q=>q.x)),miny=Math.min(...pts.map(q=>q.y)),maxx=Math.max(...pts.map(q=>q.x)),maxy=Math.max(...pts.map(q=>q.y));if(maxx-minx<.25){minx=Math.max(0,minx-.125);maxx=Math.min(p.w,minx+.25);}if(maxy-miny<.25){miny=Math.max(0,miny-.125);maxy=Math.min(p.h,miny+.25);}
 e.x=minx;e.y=miny;e.w=maxx-minx;e.h=maxy-miny;e.text=segments.map(seg=>seg.op+(seg.xy.length?' '+seg.xy.flatMap(q=>[clamp(round((q.x-minx)*1000/e.w),0,1000),clamp(round((q.y-miny)*1000/e.h),0,1000)]).join(' '):'')).join(' ');return {doc:d,selection:[i]};
}
// Editing path points, not a persistent linked connector. For open arrows re-run original geometry to retain arrowheads.
export function editEndpoint(doc,i,start,end,options={}){let e=doc.items[i],id=+e?.data?.slice(12);if(!spec(id)?.line)throw Error('open path required');let next=candidate(doc,e.page,id,start,end,options);if(!next)return null;let d=structuredClone(doc);Object.assign(d.items[i],{x:next.x,y:next.y,w:next.w,h:next.h,text:next.text});return {doc:d,selection:[i]};}
export function bindShapePlacement(surface,{getDoc,getPage,getFrame,onPreview,onCommit,onArm,onError=()=>{}}){
 let id=0,drag=null;const clear=()=>{onPreview(null);if(drag&&surface.hasPointerCapture(drag.pointer))surface.releasePointerCapture(drag.pointer);drag=null;};const cancel=()=>{clear();id=0;surface.style.cursor='';onArm?.(0);};
 const same=()=>{let f=getFrame();return drag&&getDoc()===drag.doc&&getPage()===drag.page&&JSON.stringify(f)===drag.frameKey;};
 const point=(ev,f)=>({x:(ev.clientX-f.left)*f.paperW/f.width,y:(ev.clientY-f.top)*f.paperH/f.height});const px=f=>({pxPerMM:f.width/f.paperW,deviceScale:1});const stop=e=>{e.preventDefault();e.stopImmediatePropagation();};
 const down=e=>{if(!id||e.button!==0||e.ctrlKey||e.shiftKey||e.altKey)return;let f=getFrame(),p=point(e,f);if(p.x<0||p.y<0||p.x>f.paperW||p.y>f.paperH)return;stop(e);drag={pointer:e.pointerId,start:p,doc:getDoc(),page:getPage(),frameKey:JSON.stringify(f)};surface.setPointerCapture(e.pointerId);};
 const move=e=>{if(!drag)return;stop(e);if(!same())return clear();let f=getFrame();onPreview(candidate(drag.doc,drag.page,id,drag.start,point(e,f),px(f)));};
 const up=e=>{if(!drag)return;stop(e);if(!same())return clear();let f=getFrame(),r;try{r=insertShape(drag.doc,drag.page,id,drag.start,point(e,f),px(f));}catch(err){onError(err);clear();return;}if(!r){clear();return;}cancel();onCommit(r);};
 const key=e=>{if(id&&e.key==='Escape'){stop(e);cancel();}};const lost=()=>{if(drag){drag=null;onPreview(null);}};const blur=()=>cancel();
 surface.addEventListener('pointerdown',down,true);surface.addEventListener('pointermove',move,true);surface.addEventListener('pointerup',up,true);surface.addEventListener('pointercancel',lost);surface.addEventListener('lostpointercapture',lost);window.addEventListener('keydown',key,true);window.addEventListener('blur',blur);window.addEventListener('resize',clear);
 return {arm(next){if(!spec(next))throw Error('unknown shape');cancel();id=next;surface.style.cursor='crosshair';onArm?.(id);},cancel,destroy(){cancel();surface.removeEventListener('pointerdown',down,true);surface.removeEventListener('pointermove',move,true);surface.removeEventListener('pointerup',up,true);surface.removeEventListener('pointercancel',lost);surface.removeEventListener('lostpointercapture',lost);window.removeEventListener('keydown',key,true);window.removeEventListener('blur',blur);window.removeEventListener('resize',clear);}};
}


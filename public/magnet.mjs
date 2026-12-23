// R54.5 snap.h: physical 6px threshold; layout edges precede nearby compound bounds.
import {readDocumentMeta,frames} from './document-meta.mjs';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const box=e=>({l:e.x,r:e.x+e.w,t:e.y,b:e.y+e.h});
export function magnetPlan(doc,page,ids){
 let m;try{m=readDocumentMeta(doc)}catch{return (_bounds,dx,dy)=>({dx,dy,x:null,y:null})}const p=m.sheets[page]??m.layout,d={w:p.landscape?297:210,h:p.landscape?210:297},fs=frames(p),skip=new Set(ids),targets=new Map();
 for(let [i,e]of doc.items.entries()){if(e.page!==page||skip.has(i))continue;let k=e.group>0&&!(e.kind===0&&e.idx===-3)&&!(e.kind===3&&e.idx===-4)?e.group:-1-i,q=box(e),old=targets.get(k);targets.set(k,old?{l:Math.min(q.l,old.l),r:Math.max(q.r,old.r),t:Math.min(q.t,old.t),b:Math.max(q.b,old.b)}:q)}
 const spans=[...targets.entries()].sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
 return (bounds,dx,dy,s,alt=false,dpr=1)=>{dx=clamp(dx,-bounds.l,d.w-bounds.r);dy=clamp(dy,-bounds.t,d.h-bounds.b);let x=null,y=null;if(alt)return {dx,dy,x,y};let l=bounds.l+dx,r=bounds.r+dx,t=bounds.t+dy,b=bounds.b+dy,lim=6.0001/Math.max(.0001,s*dpr);
 const test=(cur,a,edge,base)=>{let delta=edge-a;return edge>=0&&Math.abs(delta)<=lim&&(!cur||Math.abs(delta)<Math.abs(cur.delta))?{delta,ref:edge,base}:cur},xt=e=>{x=test(x,l,e,bounds.l);x=test(x,r,e,bounds.r)},yt=e=>{y=test(y,t,e,bounds.t);y=test(y,b,e,bounds.b)};
 let zone=fs.find(f=>(t+b)/2<=f.b)?.r??fs.at(-1)?.r;for(let f of fs)if(!p.regions.length||f.r===zone){x=test(x,l,f.x,bounds.l);x=test(x,r,f.x+f.w,bounds.r)}
 if(p.regions.length)for(let f of fs.filter(f=>f.c===0)){y=test(y,t,f.y,bounds.t);y=test(y,b,f.b,bounds.b)}y=test(y,t,p.top,bounds.t);y=test(y,b,d.h-p.bottom,bounds.b);
 let pinX=!!x,pinY=!!y;for(let a of spans){if(!pinX&&a.t<=b+24&&a.b>=t-24){xt(a.l);xt(a.r)}if(!pinY&&a.l<=r+24&&a.r>=l-24){yt(a.t);yt(a.b);y=test(y,t,a.b+p.gap,bounds.t);y=test(y,b,a.t-p.gap,bounds.b)}}
 if(x&&(l+x.delta<-.0001||r+x.delta>d.w+.0001))x=null;if(y&&(t+y.delta<-.0001||b+y.delta>d.h+.0001))y=null;
 return {dx:x?x.ref-x.base:dx,dy:y?y.ref-y.base:dy,x:x?.ref??null,y:y?.ref??null};
 };
}
const NS='http://www.w3.org/2000/svg';
export function clearMagnetGuide(paper){paper.querySelector(':scope > .magnet-guide')?.remove()}
export function paintMagnetGuide(paper,dim,b,match,s,dpr=1){clearMagnetGuide(paper);if(!match||match.x===null&&match.y===null)return;let svg=document.createElementNS(NS,'svg');svg.classList.add('magnet-guide');svg.setAttribute('aria-hidden','true');svg.setAttribute('viewBox','0 0 '+dim.w+' '+dim.h);let tick=5/(s*dpr);function line(x1,y1,x2,y2,width=1){let n=document.createElementNS(NS,'line');for(let [k,v]of Object.entries({x1,y1,x2,y2,stroke:'#118675','stroke-width':width/dpr,'vector-effect':'non-scaling-stroke'}))n.setAttribute(k,v);svg.append(n)}if(match.x!==null){line(match.x,0,match.x,dim.h);for(let y of [b.t+match.dy,b.b+match.dy])line(match.x-tick,y,match.x+tick,y,2)}if(match.y!==null){line(0,match.y,dim.w,match.y);for(let x of [b.l+match.dx,b.r+match.dx])line(x,match.y-tick,x,match.y+tick,2)}paper.append(svg)}

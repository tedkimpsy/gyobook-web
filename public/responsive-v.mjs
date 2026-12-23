import {openGyo,serializeGyo,layout,dimensions,itemBlock,tailInfo} from './gyo.mjs';
import {browserDiagramNeed,portableDiagram} from './diagram-portable.mjs';
import {decodeGroup,patchTSV} from './diagram-model.mjs';
const mm=25.4/72,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),assert=(v,msg)=>{if(!v)throw Error(msg)};
const APPROVED=new Set([636,637,638,639,640,641,642,643,644,645,646,647,648,649,650,651,653,654,655,656,658,659,660,661,662,663,664]);
function targetLayout(width){const landscape=width>210,dim=landscape?297:210,left=(dim-width)*.5;return{left,right:left,top:20,bottom:20,gap:4,gutter:8,columns:1,landscape}}
function normalize(d,id,width){
 const l=targetLayout(width);
 let row='GYO_LAYOUT'+(l.landscape?'_H':'')+' '+[l.left,l.right,l.top,l.bottom,l.gap,l.gutter,l.columns].join(' '),tail=d.tail.replace(/^\s*GYO_LAYOUT(?:_H)?\s+[^\r\n]+$/gm,row);if(!/^\s*GYO_LAYOUT(?:_H)?\s+/m.test(tail))tail+='\n'+row+'\n';
 tail=tail.replace(/^\s*GYO_BLOCK\s+(\d+)\s+(-?\d+)\s+(\d+)\s+([^\s]+)\s+([^\s]+)\s*$/gm,(_all,i,k,c,_w,g)=>'\nGYO_BLOCK '+i+' '+k+' '+c+' '+width+' '+g+'\n');
 return {doc:{...d,tail,meta:tailInfo(tail),items:d.items.map(e=>({...e,raw:undefined,original:undefined}))},layout:l};
}
function approvedPlan(d,w,parts,measure){
 const s=Math.min(w/660,(parts.height>400?210:142)/parts.height),left=(w-660*s)*.5;
 assert(parts.parts.length===d.items.length,'원본 도해 구성 불일치');
 for(let [i,a] of parts.parts.entries()){
  let [x,y,bw,bh,pt,fg,bg,align,t]=a,e=d.items[i];
  assert(e.data==='visual:approved:536'&&e.kind===(align<0?8:0)&&e.text===t,'원본 도해 요소 불일치');
  if(align<0){Object.assign(e,{x:left+x*s,y:y*s,w:bw*s,h:bh*s,stroke:clamp(pt*s/mm,.22,10)});continue}
  e.pt=Math.max(4,pt*s/mm);let xx=left+x*s,room=align===1?Math.min(xx,w-xx)*2:align===2?xx:w-xx,len=bw>0?bw:590;
  e.w=Math.min(room,Math.max(len*s*1.10+1.5,len*4*mm/pt*1.18+.65));
  if(e.w<Math.min(w,len*4*mm/pt*1.10+.4))e.w=Math.min(w,len*4*mm/pt*1.10+.4);
  e.x=clamp(xx-(align===1?.5:align===2?1:0)*e.w,0,Math.max(0,w-e.w));
  e.y=Math.max(0,y*s-.856*e.pt*mm);e.h=Math.max(1.6,measure(e,i,d)+.1)
 }
}
// R54.5 Motion532::cycle and ReferenceArt::Plate::ratio/captions; 20 authored marks + nine caption fields.
function originalV23Plan(d,w,measure,original){
 const v=d.items;assert(v.length===30&&v.every(e=>e.data==='visual:reference:1'),'V23 원본 구성 불일치');assert(w>=80,'이 원본 도해는 80mm 이상에서만 새 너비로 만들 수 있습니다.');
 const source=layout(original,0),sourceW=dimensions(original,0).w-source.left-source.right,sourceH=Math.min(145,sourceW*.63),sourceArtW=Math.min(sourceW,sourceH/.63),sourceLeft=(sourceW-sourceArtW)*.5,sourceTop=v[0].h+4.5;
 // Source geometry is authored in normalized plate units, not scaled text boxes.
 let coords=v.slice(1,21).map(e=>[(e.x-source.left-sourceLeft)/sourceArtW,(e.y-source.top-sourceTop)/sourceH,e.w/sourceArtW,e.h/sourceH]);
 const title=v[0];Object.assign(title,{x:0,y:0,w,pt:w>=110?17:13});title.h=Math.max(2,measure(title,0,d)+.5);
 const h=Math.min(145,w*.63),artW=Math.min(w,h/.63),left=(w-artW)*.5,top=title.h+4.5;
 for(let [j,c] of coords.entries())Object.assign(v[j+1],{x:left+c[0]*artW,y:top+c[1]*h,w:c[2]*artW,h:c[3]*h});
 const labels=[[428.5,157.143,143],[660,500,112],[428.5,842.857,143],[228,500,112],[368.5,500,263],[731.5,176.19,255],[731.5,823.81,255],[13.5,823.81,255],[13.5,176.19,255]],pt=artW<103?7.25:artW<137?8.5:10;
 for(let [j,[x,y,ww]] of labels.entries()){let i=21+j,e=v[i];Object.assign(e,{x:left+x*.001*artW,y:0,w:ww*artW*.001,pt});e.h=Math.max(2,measure(e,i,d)+.4);e.y=top+y*.001*h-e.h*.5+clamp(.175+.034*pt,.35,.78)}
}
function v42Plan(d,w,measure){
 let v=d.items;assert(v.length===17&&v[0].kind===6&&v[5].kind===8,'V42 원본 구성 불일치');
 const compact=w<115,l=w*.061,r=w*.937,span=r-l,rect=(i,x,y,w,h)=>Object.assign(v[i],{x,y,w,h});
 const text=(i,x,y,width,pt)=>{let e=v[i];e.pt=pt;rect(i,x,y,width,0);e.h=Math.max(2,measure(e,i,d)+.5);return e.y+e.h};
 const top=text(1,w*.021,3,w*.958,10.4)+1.3,xs=[.147,.425,.657,.914].map(x=>l+span*x),eventW=compact?w*.57:w*.46;
 const eventEnd=text(2,xs[1]-eventW*.5,top,eventW,compact?8.8:11.1),y=eventEnd+1.8,h=Math.max(compact?57:73,span*.532),plotEnd=y+h;
 rect(3,l,y,0,h);rect(4,l,plotEnd,span,0);rect(5,l,y,span,h);
 const ys=[.249147,.805,.528,.187537].map(a=>y+h*a);
 rect(6,xs[1],y-1.1,0,ys[1]-Math.max(2.4,w*.018)-(y-1.1));
 const dot=clamp(w*.027,2.55,4.75);
 for(let i=0;i<4;i++){let j=7+i*2,labelW=Math.min(w*.28,2*Math.min(xs[i],w-xs[i])-.2);rect(j,xs[i]-dot*.5,ys[i]-dot*.5,dot,dot);text(j+1,xs[i]-labelW*.5,ys[i],labelW,compact?9.75:12.3);v[j+1].y=i===1?ys[i]+dot*.65+1.05:ys[i]-dot*.55-1.05-v[j+1].h-(i===2?Math.max(3.3,w*.036):0)}
 let end=text(15,l,plotEnd+Math.max(4.4,w*.031),span,compact?9.6:11.2);end=text(16,w*.021,end+Math.max(3.9,w*.029),w*.958,8.35);rect(0,0,0,w,end+2.6)
}
// Narrow-column label-only optical clearance; curve geometry and text content remain unchanged.
function clearV42Labels(v,w){
 if(w>=172)return;
 const path=v[5],nums=path.text.match(/-?\d+(?:\.\d+)?/g).map(Number),samples=[];
 let x0=nums[0],y0=nums[1];for(let j=2;j<nums.length;j+=6){let [x1,y1,x2,y2,x3,y3]=nums.slice(j,j+6);
 for(let i=0;i<=400;i++){let t=i/400,u=1-t;samples.push([path.x+path.w*(u*u*u*x0+3*u*u*t*x1+3*u*t*t*x2+t*t*t*x3)/1000,path.y+path.h*(u*u*u*y0+3*u*u*t*y1+3*u*t*t*y2+t*t*t*y3)/1000])}x0=x3;y0=y3}
 const ix=[8,10,12,14],gap=1.05+path.stroke*mm*.5;
 const ink=(e,dx=0,dy=0)=>{let width=Math.min(e.w,Array.from(e.text).reduce((z,c)=>z+(/\s/.test(c)?.34:1),0)*e.pt*mm),x=e.x+(e.w-width)/2+dx;return{x,y:e.y+dy,r:x+width,b:e.y+e.h+dy}}
 const rectGap=(a,b,g)=>a.r+g>b.x&&b.r+g>a.x&&a.b+g>b.y&&b.b+g>a.y;
 const can=(i,dx,dy)=>{let e=v[i],a=ink(e,dx,dy);if(a.x<path.x||a.r>path.x+path.w||a.y<path.y-1||a.b>path.y+path.h)return false;
 if(samples.some(([x,y])=>x>a.x-gap&&x<a.r+gap&&y>a.y-gap&&y<a.b+gap))return false;
 if([7,9,11,13].some(j=>rectGap(a,{x:v[j].x,y:v[j].y,r:v[j].x+v[j].w,b:v[j].y+v[j].h},1)))return false;
 if(ix.some(j=>j!==i&&rectGap(a,ink(v[j]),1.2)))return false;
 const guide=v[6];if(a.x<guide.x+gap&&a.r>guide.x-gap&&a.y<guide.y+guide.h+gap&&a.b>guide.y-gap)return false;
 return true};
 for(let i of ix){if(can(i,0,0))continue;let best=null;for(let dx=-8;dx<=8;dx+=.25)for(let dy=-13;dy<=10;dy+=.25){if(i===10&&dy<0||i!==10&&dy>0)continue;if(v[i].x+dx<0||v[i].x+v[i].w+dx>w)continue;if(!can(i,dx,dy))continue;let cost=dx*dx+dy*dy*1.15;if(!best||cost<best.cost)best={dx,dy,cost}}if(!best)throw Error('도해의 레이블이 겹칩니다. 더 넓은 단을 선택하세요.');v[i].x+=best.dx;v[i].y+=best.dy;}
}
export function buildResponsiveV(source,width,{approved,measure=browserDiagramNeed,clearNarrow=true}={}){
 assert(Number.isFinite(width)&&width>=38&&width<=297,'도해 너비 38–297mm');let d=openGyo(serializeGyo(source));const id=Math.abs(itemBlock(d,0));
 assert(d.pages===1&&d.items.every((e,i)=>e.page===0&&e.group===d.items[0].group&&Math.abs(itemBlock(d,i))===id),'원본 단일 도해가 필요합니다.');
 const original=d;const n=normalize(d,id,width);d=n.doc;let l=n.layout;
 if(id===665||id===690){const rows=decodeGroup(id,d.items);const out=portableDiagram(serializeGyo(d),d.items[0].group,patchTSV(id,rows),measure,{targetWidth:width,targetX:l.left,targetY:l.top,freshResize:true,clearNarrow});return out}if(id===677){v42Plan(d,width,measure);if(clearNarrow)clearV42Labels(d.items,width);}
 else if(id===658&&d.items[0].data==="visual:reference:1")originalV23Plan(d,width,measure,original);else if(APPROVED.has(id)&&approved?.[id])approvedPlan(d,width,approved[id],measure);
 else throw Error('이 도해의 자동 너비 조정은 지원하지 않습니다.');
 for(let e of d.items){e.x+=l.left;e.y+=l.top;assert(e.x>=l.left-.06&&e.y>=l.top-.06&&e.x+e.w<=l.left+width+.06&&e.y+e.h<=(l.landscape?210:297)-l.bottom+.06,'도해가 쪽 또는 단 경계를 넘습니다.')}
 return openGyo(serializeGyo(d))
}

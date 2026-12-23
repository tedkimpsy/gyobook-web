import {blank,openGyo,serializeGyo,makeItem,itemBlock,remapIndexedRecord,dimensions,itemFont,nativeTypo,itemMeta} from './gyo.mjs';
import {decodeGroup,validate,curvePath} from './diagram-model.mjs';
import {readRich,writeRich,boundary} from './rich-core.mjs';
import {hasRich,paintRich} from './rich-render.mjs';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),assert=(x,m)=>{if(!x)throw Error(m)},clone=e=>makeItem({...e,raw:undefined,original:undefined});
const indexed=new Set(['GYO_BLOCK','GYO_TEXT','GYO_TEXT2','GYO_FONT','GYO_TYPO','GYO_KWORD','GYO_SIZED','GYO_GAP','GYO_ROLE','GYO_FILL_COLUMN','GYO_CELL']);
const globals=new Set(['GYO_FOLIO','GYO_LAYOUT','GYO_LAYOUT_H']);
// Include actual native stock guide strings below (generated from R54.5 source).
const guides=["내담자의 상태와 치료 목표에 따라 지지와 탐색의 비중을 조절한다. 색은 개입의 우열이나 위험도를 뜻하지 않는다.", "내담자의 상태와 치료 목표에 따라 지지와 탐색의 비중을 조절한다. 색의 농도는 개입의 강도를 뜻하지 않는다.", "내담자의 상태와 치료 목표에 따라 지지와 탐색의 비중을 조절한다. 색의 농도는 치료 효과나 점수를 뜻하지 않는다.", "내담자의 상태와 치료 목표에 따라 지지와 탐색의 비중을 조절한다. 밝은 부분이 더 나은 선택을 뜻하지는 않는다.", "내담자의 상태와 치료 목표에 따라 지지와 탐색의 비중을 조절한다. 네 가지 개입에 정해진 순서는 없다."];
function contour(w,h,radius){let r=Math.min(radius,w*.5,h*.5),k=.55228475,pt=(x,y)=>' '+clamp(Math.round(1000*x/w),0,1000)+' '+clamp(Math.round(1000*y/h),0,1000);return 'M'+pt(r,0)+' L'+pt(w-r,0)+' C'+pt(w-r+k*r,0)+pt(w,r-k*r)+pt(w,r)+' L'+pt(w,h-r)+' C'+pt(w,h-r+k*r)+pt(w-r+k*r,h)+pt(w-r,h)+' L'+pt(r,h)+' C'+pt(r-k*r,h)+pt(0,h-r+k*r)+pt(0,h-r)+' L'+pt(0,r)+' C'+pt(0,r-k*r)+pt(r-k*r,0)+pt(r,0)+' Z'}
function plan(d,w,measure){let v=d.items,cursor=0;function part(kind){let j=cursor++,e=v[j];assert(e?.kind===kind,'도해 구성 요소가 원본과 다릅니다.');return j}function rect(j,x,y,w,h){assert(v[j]&&Number.isFinite(x+y+w+h)&&w>=0&&h>=0,'도해 배치 범위 오류');Object.assign(v[j],{x,y,w,h})}function need(e,j){let m=measure(e,j,d);assert(Number.isFinite(m)&&m>=0,'텍스트 줄배치 실패');return m}
 function words(x,y,w,pad=.35){let j=part(0),e=v[j];rect(j,x,y,w,0);e.h=Math.max(2,need(e,j)+pad);return y+e.h}
 function round(j,x,y,w,h,r){assert(w>0&&h>0,'도형 크기 오류');rect(j,x,y,w,h);v[j].text=contour(w,h,r)}
 function dot(x,y,d){let j=part(2);rect(j,x-d*.5,y-d*.5,d,d)}
 function segment(x1,y1,x2,y2,arrow=false){let j=part(arrow?4:3);v[j].align=(x2<x1?1:0)|(y2<y1?2:0);rect(j,Math.min(x1,x2),Math.min(y1,y2),Math.abs(x2-x1),Math.abs(y2-y1))}
 return {v,w,part,rect,need,words,round,dot,segment,get cursor(){return cursor},done:()=>assert(cursor===v.length,'도해 요소 수 불일치')}
}
function continuum(p,rows){
 const {v,w,part,rect,need,words,round,dot,segment}=p,scale=clamp(w/172,.64,1.22),pad=clamp(.017*w,1.2,3.4),edge=clamp(.052*w,3.1,10),g=clamp(.069*w,3.8,13);
 let shell=part(8),support=part(8),expression=part(8),top=words(pad,pad+.9,w-2*pad),base=top+6.1*scale,a=words(edge,base,w*.42),b=words(w-edge-w*.42,base,w*.42),bandY=Math.max(a,b)+4.2*scale,bandH=clamp(w*.049,3.5,10.4);
 let bandWidth=w-2*edge,r=bandH*.5,lcap=part(8),rcap=part(8);round(lcap,edge,bandY,bandH,bandH,r);round(rcap,edge+bandWidth-bandH,bandY,bandH,bandH,r);
 let dx=(bandWidth-bandH)/36;for(let i=0;i<36;i++){let overlap=Math.min(.73,dx*.78),trailing=Math.min(.28,dx*.35),lo=i*dx-(i?overlap:0),hi=(i+1)*dx+(i+1<36?trailing:0);rect(part(1),edge+r+lo,bandY,hi-lo,bandH)}
 let e=edge+bandH*.45,span=w-2*e,positions=rows.map(x=>e+span*x.x/10000),low=bandY+bandH;
 for(let j=0;j<rows.length;j++){let x=positions[j];assert(!j||x-positions[j-1]>=bandH*.48,'태그 간격이 너무 좁습니다.');dot(x,bandY+bandH*.5,bandH*.45);segment(x,bandY+bandH+1.2*scale,x,bandY+bandH+6.9*scale);let step=Math.min(j?x-positions[j-1]:span,j+1<rows.length?positions[j+1]-x:span),safe=Math.min(step*.98,2*(x-pad),2*(w-pad-x));assert(safe>=4.8,'태그의 라벨 공간이 부족합니다.');let lw=Math.max(5,safe);low=Math.max(low,words(x-lw*.5,bandY+bandH+9.4*scale,lw))}
 let col=(w-2*edge-g)*.5,t=low+7.9*scale,inset=clamp(col*.075,1.35,5),accents=(v.length-44-3)%3===2;
 if(accents){let sw=.097*w,sh=.0043*w;for(let side=0;side<2;side++){let j=part(8),cx=side?w-edge-col*.5:edge+col*.5;round(j,cx-sw*.5,t,sw,sh,sh*.5)}}
 a=words(edge+inset,t+4.5*scale,col-2*inset);b=words(w-edge-col+inset,t+4.5*scale,col-2*inset);
 let h=Math.max(a,b)-t+4.5*scale;round(support,edge,t,col,h,2.4*scale);round(expression,w-edge-col,t,col,h,2.4*scale);
 let bottom=words(pad,t+h+7.4*scale,w-2*pad),j=p.cursor-1,cap=v[j];
 if(accents&&guides.includes(cap.text)&&!cap.rich){for(let text of guides)cap.h=Math.max(cap.h,need({...cap,text},-1)+.35);bottom=cap.y+cap.h}
 round(shell,0,0,w,bottom+pad+.8,2.7*scale);p.done()
}
function curve(p,rows){
 let {v,w,part,rect,need,words,segment}=p,l=w*.069,r=w*.931,span=r-l,compact=w<109,border=part(6),revised=v.length%2===0,top=words(w*.025,3.2,w*.95,.5),axisWidth=Math.min(w-4,Math.max(17,w*.12)),plotTop=top;
 if(revised)plotTop=top+1.3+Math.max(2,need({...v.at(-1),w:axisWidth},v.length-1)+.5);
 let y=Math.max(top+Math.max(12.5,w*.078),plotTop+4.2),h=Math.max(compact?41:67,span*.49),base=y+h;
 if(revised)segment(l,base,l,y-1.8,true);else segment(l,y,l,base);segment(l,base,r,base);
 let path=part(8);v[path].text=curvePath(rows);rect(path,l,y,span,h);
 let dot=clamp(w*.022,2.35,4.55),lowest=base,prior=[];
 for(let i=0;i<rows.length;i++){let q=rows[i],x=l+span*q.x/1000,yy=y+h*q.y/1000,j=part(2);rect(j,x-dot*.5,yy-dot*.5,dot,dot);let lw=Math.min(Math.max(10,w*.21),w-4),lx=clamp(x-lw*.5,2,w-lw-2),label=p.cursor;words(lx,yy,lw,.5);let a=v[label],gap=dot*.6+1+(i>0&&i+1<rows.length&&rows[i-1].y>q.y&&q.y>rows[i+1].y?1.85:0),above=yy-gap-a.h,below=yy+gap,overlaps=z=>z<top+1.3||revised&&a.x<Math.max(2,l-axisWidth*.5)+axisWidth+1&&z<plotTop+1.3||prior.some(o=>a.x<o.x+o.w+1&&a.x+a.w+1>o.x&&z<o.y+o.h+1.3&&z+a.h+1.3>o.y),valley=i>0&&i+1<rows.length&&q.y>rows[i-1].y&&q.y>rows[i+1].y,low=valley||q.y>650;
 a.y=low?below:above;if(overlaps(a.y)&&!overlaps(low?above:below))a.y=low?above:below;if(overlaps(a.y)){a.y=below;for(let o of prior)if(a.x<o.x+o.w+1&&a.x+a.w+1>o.x)a.y=Math.max(a.y,o.y+o.h+1.3)}
 lowest=Math.max(lowest,a.y+a.h);prior.push({...a})
 }
 let end=words(l,lowest+4.2,span,.5);end=words(w*.025,end+4.1,w*.95,.5);if(revised)words(Math.max(2,l-axisWidth*.5),top+1.3,axisWidth,.5);rect(border,0,0,w,end+2.6);p.done()
}
export function parseDiagramPatch(id,patch){assert(typeof patch==='string'&&patch.length<=12000,'도해 편집 데이터 한도 초과');let rows=patch.replace(/\r?\n$/,'').split(/\r?\n/).filter(Boolean).map(row=>{let [sx,sy,si,...label]=row.split('\t');assert([sx,sy,si].every(x=>typeof x==='string'&&/^-?\d+$/.test(x))&&label.length===1&&!/[\x00-\x1f\x7f]/.test(label[0]),'도해 편집 숫자 또는 라벨 오류');return {x:Number(sx),y:Number(sy),source:Number(si),label:label.join('\t')}});return validate(id,rows)}
// Native Inline::revalue retains non-bold traits; full-range styles extend
// over replacement, partial edits retain only unchanged prefix/suffix.
function revalueNative(doc,index,text){let m=readRich(doc,index),old=m.text;if(old===text)return doc;let out=[];const push=(a,b,r)=>{let t={...r,from:a,to:b,flags:r.flags&~1};if(a===b||!(t.flags||t.shade||t.size||t.color>=0||t.face||t.marker>=0))return;out.push(t)};
 if(m.runs.length===1&&m.runs[0].from===0&&m.runs[0].to===old.length){push(0,text.length,m.runs[0]);return writeRich(doc,index,text,out)}
 let pre=0,suf=0,lim=Math.min(old.length,text.length);while(pre<lim&&old[pre]===text[pre])pre++;while(pre&&(!boundary(old,pre)||!boundary(text,pre)))pre--;while(pre+suf<lim&&old[old.length-1-suf]===text[text.length-1-suf])suf++;while(suf&&(!boundary(old,old.length-suf)||!boundary(text,text.length-suf)))suf--;
 for(let r of m.runs){if(r.from<pre)push(r.from,Math.min(r.to,pre),r)}
 for(let r of m.runs){let a=Math.max(r.from,old.length-suf),b=Math.min(r.to,old.length);if(a<b)push(text.length-old.length+a,text.length-old.length+b,r)}
 return writeRich(doc,index,text,out)
}
function clearV30Tag(out,w,measure){
 if(w>=172)return out;
 let items=out.items,frame=items[0],rows=decodeGroup(665,items);
 for(let j=0;j<rows.length;j++){
  const i=46+3*j,e=items[i];if(e.text!=='직면·해석')continue;
  const line=1.1*e.pt*25.4/72,need=measure(e,i,out);if(need<=line+.001)continue;
  const old={x:e.x,w:e.w,h:e.h},right=frame.x+frame.w-1.4,left=Math.max(frame.x+1.4,j?items[i-3].x+items[i-3].w+1.5:frame.x+1.4);
  let cx=old.x+old.w/2,found=false;for(let width=old.w+.25;width<=right-left+.001;width+=.25){e.w=width;e.x=clamp(cx-width/2,left,right-width);if(measure(e,i,out)<=line+.001){found=true;break}}
  if(!found)Object.assign(e,old);else {e.h=Math.max(2,line+.45);e.raw=undefined;e.original=undefined}
 }
 return openGyo(serializeGyo(out))
}
export function portableDiagram(bytes,group,patch,measure=browserDiagramNeed,options={}){
 let d=openGyo(bytes);assert(d.pages===1&&!d.images.length&&d.items.length&&d.items.every(e=>e.group===group&&e.page===0),'독립 단일 도해만 편집할 수 있습니다.');
 let id=Math.abs(itemBlock(d,0));assert([665,690].includes(id)&&d.items.every((e,i)=>Math.abs(itemBlock(d,i))===id&&e.data==='textbook:block:1'),'지원하지 않는 도해 구성');
 const original=decodeGroup(id,d.items),rows=parseDiagramPatch(id,patch),off=id===665?44:5,stride=id===665?3:2,n=original.length;
 assert(rows.every(e=>e.source<n),'원본 태그가 없습니다.');
 for(let row of d.meta.rows)assert(row.id===undefined?globals.has(row.k):indexed.has(row.k),'지원하지 않는 도해 메타데이터');
 let indices=Array.from({length:off},(_,i)=>i),changes=[];
 for(let [i,r] of rows.entries()){let start=off+r.source*stride;for(let j=0;j<stride;j++)indices.push(start+j);changes.push({marker:off+i*stride,label:off+i*stride+stride-1,row:r})}
 for(let i=off+n*stride;i<d.items.length;i++)indices.push(i);
 let out=blank();out.tail='\n'+d.meta.rows.filter(r=>r.id===undefined).map(r=>r.line.trim()).join('\n')+'\n';out.items=indices.map((i,j)=>{for(let row of d.meta.rows)if(row.id===i)out.tail+='\n'+remapIndexedRecord(row.line,j)+'\n';return clone(d.items[i])});out=openGyo(serializeGyo(out));
 for(let c of changes){out.items[c.marker].idx=id===665?181000+c.row.x:451000+c.row.x*1001+c.row.y;out=revalueNative(out,c.label,c.row.label);out=openGyo(serializeGyo(out))}
 let base=d.items[0],dim=dimensions(d,0),targetW=options.targetWidth??base.w,targetX=options.targetX??base.x,targetY=options.targetY??base.y;
 if(options.freshResize){
  assert(Number.isFinite(targetW)&&targetW>=38&&targetW<=297&&Number.isFinite(targetX+targetY),'도해 새 단 너비 오류');
  if(id===665){let scale=clamp(targetW/172,.64,1.22),tail=(out.items.length-44-3)%3===2?5:3;out.items[3].pt=Math.max(9,10.6*scale);out.items[4].pt=out.items[5].pt=Math.max(10,16.6*scale);for(let j=0;j<rows.length;j++)out.items[46+3*j].pt=Math.max(8.5,12.1*scale);out.items.at(-3).pt=out.items.at(-2).pt=Math.max(9,13*scale);out.items.at(-1).pt=Math.max(7.8,(tail===5?9.55:8.8)*scale)}
  else {let compact=targetW<109,revised=out.items.length%2===0;out.items[1].pt=10.5;for(let j=0;j<rows.length;j++)out.items[6+2*j].pt=compact?8.6:10.5;out.items.at(revised?-3:-2).pt=compact?8.8:10.3;out.items.at(revised?-2:-1).pt=8.35;if(revised)out.items.at(-1).pt=compact?8.4:9.4}
 }
 for(let [i,e] of out.items.entries())e.rich=hasRich(out,i);
 const p=plan(out,targetW,measure);if(id===665)continuum(p,rows);else curve(p,rows);
 for(let e of out.items){e.x+=targetX;e.y+=targetY;assert(e.x>=-.001&&e.y>=-.001&&e.x+e.w<=dim.w+.001&&e.y+e.h<=dim.h+.001,'도해가 쪽 범위를 벗어납니다.');delete e.rich}
 let result=openGyo(serializeGyo(out));if(id===665&&options.clearNarrow!==false)result=clearV30Tag(result,targetW,measure);decodeGroup(id,result.items);return result
}
function diagramRows(e,i=-1,d=null){
 let p=document.createElement('div');Object.assign(p.style,{position:'fixed',left:'-9999px',visibility:'hidden',width:e.w*96/25.4+'px',fontFamily:(d&&i>=0?'"'+itemFont(d,i).replaceAll('"','')+'",':'')+'Pretendard,"Pretendard Variable","Malgun Gothic","Noto Sans CJK KR",sans-serif',fontSize:e.pt*96/72+'px',fontWeight:d&&i>=0?nativeTypo(d,i,e).weight:e.bold?'700':'400',letterSpacing:d&&i>=0?nativeTypo(d,i,e).tracking:'normal',lineHeight:e.step,whiteSpace:'pre-wrap',wordBreak:d&&i>=0&&itemMeta(d,i,'GYO_KWORD')?'keep-all':'normal',overflowWrap:'anywhere',lineBreak:'strict',margin:'0',padding:'0'});document.body.append(p);
 try{let rows=[];for(let line of e.text.replace(/\r\n?/g,'\n').split('\n')){if(!line){rows.push('');continue}p.textContent=line;let n=p.firstChild,rg=document.createRange(),curr='',last=null;
 for(let seg of new Intl.Segmenter('ko',{granularity:'grapheme'}).segment(line)){rg.setStart(n,seg.index);rg.setEnd(n,seg.index+seg.segment.length);let rect=rg.getClientRects()[0],y=rect?.top;if(last!==null&&y!==undefined&&Math.abs(last-y)>1&&curr){rows.push(curr);curr=''}if(y!==undefined)last=y;curr+=seg.segment}rows.push(curr)}return rows
 }finally{p.remove()}
}

export function browserDiagramNeed(e,i,d){
 let peak=e.pt,n;
 if(i>=0&&hasRich(d,i)){
  let m=readRich(d,i);peak=Math.max(e.pt,...m.runs.map(r=>(r.size||0)/100));let view=document.createElement('div');
  Object.assign(view.style,{position:'fixed',left:'-10000px',visibility:'hidden',width:e.w*96/25.4+'px',fontFamily:'"'+itemFont(d,i).replaceAll('"','')+'",Pretendard,"Malgun Gothic",sans-serif',fontSize:e.pt*96/72+'px',fontWeight:nativeTypo(d,i,e).weight,letterSpacing:nativeTypo(d,i,e).tracking,lineHeight:e.step,whiteSpace:'pre-wrap',wordBreak:itemMeta(d,i,'GYO_KWORD')?'keep-all':'normal',overflowWrap:'anywhere',lineBreak:'strict'});
  document.body.append(view);try{paintRich(view,d,i,1);let boxes=[];for(let span of view.querySelectorAll('.rich-run')){let t=span.firstChild;if(!t)continue;for(let q of new Intl.Segmenter('ko',{granularity:'grapheme'}).segment(t.data)){let r=new Range();r.setStart(t,q.index);r.setEnd(t,q.index+q.segment.length);let box=r.getBoundingClientRect();if(!boxes.some(b=>Math.min(b.bottom,box.bottom)-Math.max(b.top,box.top)>.5*Math.min(b.height,box.height)))boxes.push({top:box.top,bottom:box.bottom,height:box.height})}}n=Math.max(1,boxes.length)}finally{view.remove()}
 }else n=diagramRows(e,i,d).length;
 return (1.1+Math.max(0,n-1)*e.step)*peak*25.4/72
}

const NS='http://www.w3.org/2000/svg',pxPerMm=96/25.4;
const svg=(tag,a={})=>{let n=document.createElementNS(NS,tag);for(let[k,v]of Object.entries(a))n.setAttribute(k,String(v));return n};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function fitPercent({clientWidth,clientHeight,paddingX=0,paddingY=0,pageWidths,pageHeights,gap=0,rulers=false,labels=0,mode='page'}){
 const availableW=clientWidth-paddingX-gap-(rulers?24*pageWidths.length:0),availableH=clientHeight-paddingY-labels-(rulers?21:0);
 if(!pageWidths.length||!pageHeights.length||!pageWidths.every(v=>v>0)||!pageHeights.every(v=>v>0)||availableW<=0||availableH<=0)return 20;
 const w=pageWidths.reduce((a,b)=>a+b,0),h=Math.max(...pageHeights),fitW=availableW/(w*pxPerMm),fitH=availableH/(h*pxPerMm);
 return clamp(Math.floor((mode==='width'?fitW:Math.min(fitW,fitH))*100),20,100)
}
export function tickSpec(s){for(let [major,minor] of [[10,2],[20,5],[50,10],[100,20]])if(major*s>=37)return {major,minor};return {major:100,minor:25}}
export function multiples(extent,origin,step){let rows=[];for(let n=Math.ceil((-origin-.001)/step);n<=Math.floor((extent-origin+.001)/step);n++)rows.push({mm:origin+n*step,n});return rows}
export const defaultAids=()=>({rulers:false,grid:false,center:false,margins:false,centerOrigin:true});
const line=(x,y,xx,yy,color,dash=false)=>svg('line',{x1:x,y1:y,x2:xx,y2:yy,stroke:color,'stroke-width':1,'vector-effect':'non-scaling-stroke',...(dash?{'stroke-dasharray':'1 4'}:{})});
function overlay(p,cls,vb){let n=svg('svg',{class:'canvas-aid '+cls,viewBox:vb,'aria-hidden':'true',focusable:'false'});p.append(n);return n;}
function label(x,y,t,s,primary=false){let n=svg('text',{x,y,fill:primary?'#19705d':'#4d625c','font-family':'Pretendard, sans-serif','font-size':10/s,'font-weight':400,'text-anchor':'middle','dominant-baseline':'middle'});n.textContent=t;return n;}
export function paintAids(paper,dim,l,s,state){
 paper.querySelectorAll(':scope > .canvas-aid').forEach(n=>n.remove());if(!(s>0)||!Number.isFinite(s))return;
 const {w,h}=dim,{left,right,top,bottom}=l,ox=state.centerOrigin?w/2:0,oy=state.centerOrigin?h/2:0;
 if(state.grid||state.center||state.margins){let g=overlay(paper,'guide-layer',`0 0 ${w} ${h}`);if(state.grid){for(let {mm:v}of multiples(w,ox,20))if(v>.01&&v<w-.01)g.append(line(v,0,v,h,'#c9d4d1',true));for(let {mm:v}of multiples(h,oy,20))if(v>.01&&v<h-.01)g.append(line(0,v,w,v,'#c9d4d1',true));}
 if(state.margins){for(let v of [left,w-right])g.append(line(v,top,v,h-bottom,'#8ca6b8',true));for(let v of [top,h-bottom])g.append(line(left,v,w-right,v,'#8ca6b8',true))}
 if(state.center){g.append(line(w/2,0,w/2,h,'#77a995'),line(0,h/2,w,h/2,'#77a995'))}}
 if(!state.rulers)return;const {major,minor}=tickSpec(s),rw=24/s,rh=21/s,edge='#d0dcd7',track='#f5f8f7',margin='#e7eeeb',tick='#7b9188';
 let a=overlay(paper,'ruler-top',`0 0 ${w} ${rh}`),b=overlay(paper,'ruler-left',`0 0 ${rw} ${h}`),c=overlay(paper,'ruler-corner',`0 0 ${rw} ${rh}`);
 const rect=(x,y,w,h,fill)=>svg('rect',{x,y,width:w,height:h,fill});a.append(rect(0,0,w,rh,track),rect(0,0,left,rh,margin),rect(w-right,0,right,rh,margin));b.append(rect(0,0,rw,h,track),rect(0,0,rw,top,margin),rect(0,h-bottom,rw,bottom,margin));c.append(rect(0,0,rw,rh,track),label(rw/2,rh/2,'cm',s));
 for(let {mm:v}of multiples(w,ox,minor)){let rel=v-ox,m=Math.abs(rel/major-Math.round(rel/major))<.001,t=(m?7:3)/s;a.append(line(v,rh-t,v,rh,tick));if(m&&v>=11/s&&v<=w-11/s)a.append(label(v,(rh-t)/2,Math.round(rel/10),s,Math.abs(rel)<.01))}
 for(let {mm:v}of multiples(h,oy,minor)){let rel=v-oy,m=Math.abs(rel/major-Math.round(rel/major))<.001,t=(m?6:3)/s;b.append(line(rw-t,v,rw,v,tick));if(m&&v>=5/s&&v<=h-5/s)b.append(label((rw-t)/2,v,Math.round(rel/10),s,Math.abs(rel)<.01))}
 a.append(line(0,rh,w,rh,edge));b.append(line(rw,0,rw,h,edge));c.append(line(0,rh,rw,rh,edge),line(rw,0,rw,rh,edge));
}
export function pageFitInputs(workspace,doc,page,viewMode,{dimensions,rulers=false,cover=false}){
 const st=getComputedStyle(workspace),padX=parseFloat(st.paddingLeft)+parseFloat(st.paddingRight),padY=parseFloat(st.paddingTop)+parseFloat(st.paddingBottom);
 const first=cover?(page===0?0:1+2*Math.floor((page-1)/2)):page-page%2,pg=viewMode==='facing'&&doc.pages>1?[first,cover&&first===0?0:Math.min(doc.pages-1,first+1)]:[page],ds=pg.map(i=>dimensions(doc,i));
 return {clientWidth:workspace.clientWidth,clientHeight:workspace.clientHeight,paddingX:padX,paddingY:padY,pageWidths:ds.map(d=>d.w),pageHeights:ds.map(d=>d.h),gap:pg.length>1?(rulers?36:20):0,rulers,labels:viewMode==='single'?0:30};
}

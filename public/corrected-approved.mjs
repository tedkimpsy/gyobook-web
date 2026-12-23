import {openGyo,serializeGyo,makeItem,itemBlock,tailInfo,remapIndexedRecord} from './gyo.mjs';
import {browserDiagramNeed} from './diagram-portable.mjs';
const mm=25.4/72,IDS=new Set([640,643,645,650]);
function artCommands(a){const [x,y,w,h]=a,t=a[8].split(/\s+/),out=[];for(let i=0;i<t.length;){let c=t[i++],n=c==='Z'?0:c==='C'?6:c==='M'||c==='L'?2:0;if(!n&&c!=='Z')throw Error('Unsupported source path');let z=t.slice(i,i+n).map(Number);i+=n;out.push([c,...z.map((v,j)=>(j%2?y:h*0+x)+(j%2?h:w)*v/1000)])}return out}
function curveArrow(start,c1,c2,end,head=12){let dx=end[0]-c2[0],dy=end[1]-c2[1],l=Math.hypot(dx,dy),ux=dx/l,uy=dy/l,back=[end[0]-ux*head,end[1]-uy*head],q=head*.45;return [['M',...start],['C',...c1,...c2,...end],['M',back[0]-uy*q,back[1]+ux*q],['L',...end],['L',back[0]+uy*q,back[1]-ux*q]]}
function polyArrow(start,end,head=12){let dx=end[0]-start[0],dy=end[1]-start[1],l=Math.hypot(dx,dy),ux=dx/l,uy=dy/l,bx=end[0]-ux*head,by=end[1]-uy*head,q=head*.45;return [['M',...start],['L',...end],['M',bx-uy*q,by+ux*q],['L',...end],['L',bx+uy*q,by-ux*q]]}
function putPath(e,cmds,scale,left,top){let xs=[],ys=[];for(let [op,...a]of cmds)for(let i=0;i<a.length;i+=2){xs.push(a[i]);ys.push(a[i+1])}let l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys),w=Math.max(.001,r-l),h=Math.max(.001,b-t);Object.assign(e,{x:left+l*scale,y:top+t*scale,w:w*scale,h:h*scale,text:cmds.map(([op,...a])=>op+(a.length?' '+a.map((v,i)=>Math.round(1000*((i%2?v-t:v-l)/(i%2?h:w)))).join(' '):'')).join(' '),raw:undefined,original:undefined})}
/** Explicit new review variant; never write canonical source. */
export function correctedApproved(source,approved,measure=browserDiagramNeed){
 let d=openGyo(serializeGyo(source)),id=Math.abs(itemBlock(d,0)),a=approved[id];if(!IDS.has(id)||!a||d.items[0]?.data!=='visual:approved:536'||d.items.length!==a.parts.length)throw Error('정확한 원본 도해만 수정할 수 있습니다.');
 let all=d.items,scale=all[0].pt*mm/a.parts[0][4],left=all[0].x-a.parts[0][0]*scale,top=Math.min(...all.filter(e=>e.kind===8).map((e,i)=>1e9)); // anchor from exact verified original path geometry
 let idx=all.findIndex((e,i)=>e.kind===8&&a.parts[i][7]<0);top=all[idx].y-a.parts[idx][1]*scale;left=all[idx].x-a.parts[idx][0]*scale;
 if(id===640){
  let cmds=artCommands(a.parts[7]);cmds.push(['M',530,182],['C',534,190,538,199,541,206],['M',544,213],['L',547,223]);putPath(all[7],cmds,scale,left,top);
  putPath(all[8],[['M',532,214],['L',547,223],['L',551,206]],scale,left,top);
 }else if(id===643){
  let arcs=[curveArrow([139.7,245.2],[155,215],[201,217],[225.7,243.7]),curveArrow([226.9,212.2],[235,176],[273,165],[296.7,191.4]),curveArrow([320,184.3],[342,167],[386,179],[397,224.3]),curveArrow([415.8,217],[425,190],[458,175],[506,188.6])];
  for(let i=0;i<arcs.length;i++)putPath(all[6+i],arcs[i],scale,left,top);
 }else if(id===645){
  let original=artCommands(a.parts[3]);const rot=original.slice(6,11); // exact original rotation arrow only, preserve all other shapes.
  let cmds=[['M',299,99],['L',269,99],...polyArrow([269,99],[269,263],12),...rot,...polyArrow([422,196],[422,252],12),...polyArrow([516,172],[516,229],12)];
  putPath(all[3],cmds,scale,left,top);
 }else if(id===650){
  let template=all[8],newIndex=all.length;
  let extra=makeItem({...template,text:'신간',raw:undefined,original:undefined});all.push(extra);for(let row of d.meta.rows)if(row.id===8)d.tail+='\n'+remapIndexedRecord(row.line,newIndex)+'\n';d.meta=tailInfo(d.tail);
  all[8].text='자료 종류';let labels=[6,7,8,newIndex,9,10,11],ys=[52,96.088,139.912,184,228.088,271.912,316];
  for(let j=0;j<labels.length;j++){let i=labels[j],e=all[i];e.x=left+510*scale;e.w=145*scale;e.h=Math.max(2,measure(e,i,d)+.4);e.y=top+ys[j]*scale-e.h*.5+.3;e.raw=undefined;e.original=undefined}
 }
 return openGyo(serializeGyo(d))
}



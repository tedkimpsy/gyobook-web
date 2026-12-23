// R54.5 Counsel::build/fit layout adapted to a portable geometry function.
// Caller provides actual PNG dimensions/bytes and a text measurement function.
// Same native GYO idx, layer order, coordinates/formulas, and original portraits.
import {validate,portraits,facing} from './counsel-model.mjs';
import {makeItem,blank,serializeGyo,openGyo} from './gyo.mjs';
const scales=[1,1,1,1,.94,.94,.8,.8,1,1,1,1],tag='textbook:block:1';
const bodyInk=0x263b34,teal=0x265e54,green=0xf4faf6,greenEdge=0xaac7b7,sand=0xfdf8ea,sandEdge=0xc6b58b;
const floorOutline='M 0 470 C 5 201 205 0 492 0 C 780 0 995 195 1000 453 C 1000 722 834 1000 505 1000 C 178 1000 0 753 0 470 Z';
const thoughtRounded='M 34 0 L 966 0 C 994 0 1000 35 1000 132 L 1000 868 C 1000 965 994 1000 966 1000 L 34 1000 C 6 1000 0 965 0 868 L 0 132 C 0 35 6 0 34 0 Z';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const written=t=>/[^\s\u200b\ufeff]/u.test(t||'');
const speechTailMm=1.95;
function speechPath(h,numbered){if(!Number.isFinite(h)||h<4)throw Error('말풍선 높이가 너무 작습니다.');let y=numbered?0:clamp(Math.round(1000*speechTailMm/h),1,480),r=clamp(Math.round(1500/h),1,225),t=Math.trunc(r/3);return 'M 30 '+y+(numbered?'':' L 457 '+y+' L 500 0 L 543 '+y)+' L 970 '+y+' C 990 '+y+' 1000 '+(y+t)+' 1000 '+(y+r)+' L 1000 '+(1000-r)+' C 1000 '+(1000-t)+' 990 1000 970 1000 L 30 1000 C 10 1000 0 '+(1000-t)+' 0 '+(1000-r)+' L 0 '+(y+r)+' C 0 '+(y+t)+' 10 '+y+' 30 '+y+' Z'}
export function counselColumns(count,w){let cap=clamp(Math.trunc((w+4)/46),1,3);return Math.min(count,cap===3&&count===4?2:cap)}
export function counselMeasureFields(model,width){validate(model);let n=model.people.length,c=counselColumns(n,width),cw=(width-4.3*(c-1))/c,shared=model.arrangement==='shared'&&width>=Math.max(83,25*n),pad=cw>=48?3.3:2.65,fields=[];const put=(id,text,pt,weight,step,widthMM,align='left')=>fields.push({id,text,pt,weight,step,widthMM,align,font:'Pretendard',wrapMode:'legacy'});put(model.arrangement==='shared'?7956:7959,model.title||'상담 장면',14,700,1.55,width);for(let i=0;i<n;i++){let p=model.people[i],base=7960+i*10;if(shared){put(base+8,String.fromCharCode(0x2460+i),10,700,1.55,10,'center');put(base+9,String.fromCharCode(0x2460+i),10.4,700,1.45,7,'center')}put(base+1,p.role,10.7,700,1.45,shared?cw-11:cw,shared?'left':'center');if(p.speech)put(base+3,p.speech,10.4,400,1.45,cw-2*pad);if(p.thought)put(base+5,p.thought,10.4,400,1.45,cw-2*pad)}if(written(model.explanation)){put(7957,'장면 해설',10,700,1.55,width);put(7958,model.explanation,10.6,400,1.46,width)}return fields}
export function measureCounselNativeNeed(rows){const by=new Map(rows.map(r=>[r.id,r]));return(e,w)=>{let r=by.get(e.idx);if(!r||r.text!==e.text||Math.abs(r.widthMM-w)>.0001||r.pt!==e.pt||r.step!==e.step||r.weight!==(e.bold?700:400))throw Error('상담 장면의 측정 정보 불일치: '+e.idx);return (1.1+Math.max(0,r.rows.length-1)*e.step)*e.pt*25.4/72}}
export async function composeCounsel(model,width,{resolveImage,measure,originX=19,originY=25,group=1,layout={left:19,right:19,top:25,bottom:25,gap:4,gutter:8,columns:1,landscape:false}}){
 validate(model);if(!Number.isFinite(width)||width<42||width>297.001)throw Error('장면 너비가 올바르지 않습니다.');
 let n=model.people.length,c=counselColumns(n,width),gap=4.3,cw=(width-gap*(c-1))/c,shared=model.arrangement==='shared'&&width>=Math.max(83,25*n),wantsShared=model.arrangement==='shared',records=[],artFirst=[],images=[],imageKey=new Map(),parts=[];
 const item=(idx,kind,o={})=>makeItem({idx,kind,group,data:tag,...o});
 const box=(e,x,y,w,h)=>Object.assign(e,{x,y,w,h});
 const text=(e,x,y,w)=>{let h=Math.max(1,measure(e,w)+.28);if(!Number.isFinite(h)||h<1)throw Error('말풍선 텍스트 크기를 계산하지 못했습니다.');box(e,x,y,w,h);return y+h};
 const txt=(idx,value,pt,fg,bold=0,align=0,step=1.45)=>item(idx,0,{text:value,pt,fg,bold,align,step});
 let title=txt(wantsShared?7956:7959,model.title||'상담 장면',14,bodyInk,1,0,1.55);records.push(title);let floor=null;if(wantsShared){floor=item(7955,8,{text:floorOutline,fg:-1,bg:0xeeebe4,stroke:.45});records.push(floor)}
 let y=text(title,0,0,width)+4;
 for(let i=0;i<n;i++){let p=model.people[i],base=7960+i*10,flipped=facing(i,n,c,p.face,shared),im=await resolveImage(p,flipped);if(!im?.bytes||!im.width||!im.height)throw Error('원본 인물 이미지를 찾지 못했습니다.');let key=im.key??(p.art+':'+flipped);if(!imageKey.has(key)){images.push({bytes:im.bytes,mime:'image/png'});imageKey.set(key,images.length)}let a={image:im,art:item(base+10000*(1+p.art+12*(2*p.face+Number(flipped))),5,{data:String(imageKey.get(key)),text:''})},role=txt(base+1,p.role,10.7,teal,1,1,1.45);a.role=role;parts.push(a);
 if(wantsShared){a.seat=txt(base+8,String.fromCharCode(0x2460+i),10,teal,1,1,1.55);artFirst.push(a.art,a.seat);if(p.speech){a.sf=item(base+2,8,{bg:green,fg:greenEdge,text:'',stroke:.55});records.push(a.sf)}a.num=txt(base+9,String.fromCharCode(0x2460+i),10.4,teal,1,1,1.45);records.push(a.num)}else records.push(a.art);
 records.push(role);if(p.speech){if(!wantsShared){a.sf=item(base+2,8,{bg:green,fg:greenEdge,text:'',stroke:.55});records.push(a.sf)}a.speech=txt(base+3,p.speech,10.4,bodyInk);records.push(a.speech)}
 if(p.thought){a.tf=item(base+4,8,{bg:sand,fg:sandEdge,text:thoughtRounded,stroke:.55});a.da=item(base+6,2,{bg:sand,fg:sandEdge,stroke:.55});a.db=item(base+7,2,{bg:sand,fg:sandEdge,stroke:.55});a.thought=txt(base+5,p.thought,10.4,bodyInk);records.push(a.tf,a.da,a.db,a.thought)}
 }
 if(wantsShared){records.splice(2,0,...artFirst);if(shared){let span=Math.min(width-5,183),step=span/n,left=(width-span)/2,height=Math.min(63,step+5),floorY=y+height;box(floor,Math.max(1,left+step*.1),floorY-10.2,span-step*.2,22);for(let i=0;i<n;i++){let a=parts[i],p=model.people[i],nx=(2*i+1)/n-1,depth=Math.abs(nx),center=left+(i+.5)*step,bottom=floorY+depth*depth*7,ratio=a.image.width/a.image.height,ww=Math.min((step-3)*(.91+.09*depth)*scales[p.art],(height-1)*ratio,a.image.width*25.4/300);box(a.art,center-ww/2,bottom-ww/ratio,ww,ww/ratio);text(a.seat,center-5,bottom+.9,10)}y=floorY+19.4}else{floor.fg=floor.bg=-1;box(floor,0,y,.05,.05);for(let a of parts){for(let e of [a.seat,a.num]){e.text='';box(e,0,y,.05,.05)}}}}
 for(let row=0;row<n;row+=c){let kN=Math.min(c,n-row),offset=(width-kN*cw-(kN-1)*gap)/2,end=y;
  for(let k=0;k<kN;k++){let i=row+k,a=parts[i],p=model.people[i],x=offset+k*(cw+gap),q,inCard=shared&&!!a.sf;if(shared){a.role.align=0;let ly=y+(inCard?2.2:1);q=Math.max(text(a.num,x+2,ly,7),text(a.role,x+10,ly,cw-11))+1.35}else{let ratio=a.image.width/a.image.height,maxH=Math.min(64,cw*1.08),h=Math.min(maxH*scales[p.art],(cw-4)/ratio,a.image.height*25.4/300),pw=ratio*h;box(a.art,x+(cw-pw)/2,y+maxH-h,pw,h);a.role.align=1;q=text(a.role,x,y+maxH+1.45,cw)+1.35}
   let pad=cw>=48?3.3:2.65;if(a.sf){let top=inCard?y:q,inset=inCard?.1:shared?2.55:speechTailMm+2.55,b=text(a.speech,x+pad,q+inset,cw-2*pad)+2.55;box(a.sf,x,top,cw,b-top);a.sf.text=speechPath(a.sf.h,shared);q=b+2.35}
   if(a.tf){let start=q+3.4,b=text(a.thought,x+pad,start+2.75,cw-2*pad)+2.5;box(a.tf,x,start,cw,b-start);box(a.da,x+cw/2-2.15,q+.1,.92,.92);box(a.db,x+cw/2-.43,q+1.25,1.45,1.45);q=b+2.35}end=Math.max(end,q)
  }y=end+(shared?4:6)
 }
 if(written(model.explanation)){let head=txt(7957,'장면 해설',10,teal,1,0,1.55),body=txt(7958,model.explanation,10.6,bodyInk,0,0,1.46);let at=text(head,0,y+1,width);text(body,0,at+1.7,width);records.push(head,body)}
 let H=layout.landscape?210:297,W=layout.landscape?297:210;
 if(records.some(e=>![e.x,e.y,e.w,e.h].every(Number.isFinite)||e.w<=0||e.h<=0||e.x<-.001||e.x+e.w>width+.001||originY+e.y+e.h>H-.01||originX+e.x+e.w>W+.001))throw Error('이 너비에서는 장면이 한 쪽을 벗어납니다. 단을 넓히거나 말풍선·해설을 줄여 주세요.');
 let d=blank();d.images=images;d.items=records.map(e=>({...e,x:e.x+originX,y:e.y+originY}));d.tail='\nGYO_LAYOUT'+(layout.landscape?'_H':'')+' '+[layout.left,layout.right,layout.top,layout.bottom,layout.gap,layout.gutter,layout.columns].join(' ')+'\n';for(let i=0;i<records.length;i++)d.tail+='GYO_BLOCK '+i+' -697 0 0 -1\n';return openGyo(serializeGyo(d))
}

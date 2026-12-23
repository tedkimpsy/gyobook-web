import {measureLegacyAnnotation} from './annotation-legacy-measure.mjs';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),lround=x=>x<0?-Math.round(-x):Math.round(x),trunc=Math.trunc;
const ink17=0x1c2528,teal=0x105c53,dark=0x183930,ink=0x253431,soft=0xeff5f2,rust=0x8d4225;
const number=n=>{let a=Math.abs(n),f=a%100;return (n<0?'-':'')+Math.floor(a/100)+(f?'.'+String(f).padStart(2,'0').replace(/0$/,''):'')};
const qstr=s=>'"'+String(s).replaceAll('\\','\\\\').replaceAll('"','\\"')+'"';
export function encodeMeasure(q){if(q.kind==='V22')return 'V22/1 '+q.minutes;return 'V17/1 '+(q.inkStyle?'S ':'')+['mode','lo','hi','now','goal','steps'].map(k=>q[k]).join(' ')+' '+['unit','a','b',...(q.inkStyle?['prompt','caption']:[])].map(k=>qstr(q[k])).join(' ')+(['headingPct','textPct','linePct'].some(k=>q[k]!==100)?' T '+['headingPct','textPct','linePct'].map(k=>q[k]).join(' '):'')}
export function validateMeasure(q,w){
 if(!Number.isFinite(w)||w<38||w>297.001)throw Error('도해 너비 범위 오류');
 function text(t,n,required=true){return typeof t==='string'&&t.length<=n&&!/[\t\r\n]/.test(t)&&(!required||!!t.trim())}
 if(q.kind==='V22'){if(!Number.isInteger(q.minutes)||q.minutes<0||q.minutes>60||!text(q.title,32)||!text(q.subject,32))throw Error('남은 시간 0~60분, 제목과 설명 각각 한 줄 32자 이내');return}
 if(q.kind!=='V17'||!['mode','lo','hi','now','goal','steps','headingPct','textPct','linePct'].every(k=>Number.isInteger(q[k]))||q.mode<0||q.mode>2||q.lo<-100000000||q.hi>100000000||q.lo>=q.hi||q.now<q.lo||q.now>q.hi||q.goal<=q.lo||q.goal>q.hi||q.steps<2||q.steps>20||q.headingPct<75||q.headingPct>130||q.textPct<80||q.textPct>115||q.linePct<50||q.linePct>180||!text(q.title,72)||!text(q.a,16)||!text(q.b,16)||!text(q.unit,10,false)||(q.inkStyle&&(!text(q.prompt,64,false)||!text(q.caption,32,false))))throw Error('눈금 범위, 제목, 항목명 또는 스타일을 확인하세요.')
}
class Plan{
 constructor(w){this.w=w;this.v=[];this.faces=new Set();this.lines=new Map()}
 part(kind,fg,bg=-1){let e={page:0,kind,x:0,y:0,w:0,h:0,pt:11.5,step:1.55,stroke:.65,bold:0,align:0,fg,bg,group:1,type:0,idx:0,data:'textbook:block:1',text:''};this.v.push(e);return e}
 get last(){return this.v.at(-1)}
 text(x,y,w,t,pt=10,bold=false,fg=ink,align=0,step=1.56,pad=.5,min=2,face=false){
  let e=this.part(0,fg);Object.assign(e,{x,y,w,text:t,pt,step,bold:+bold,align});
  let lines=measureLegacyAnnotation([{id:'t',text:t,widthMM:w,pt,weight:bold?700:400}])[0].rows.map(x=>x.text);this.lines.set(this.v.length-1,lines);
  e.h=Math.max(min,(1.1+Math.max(0,lines.length-1)*step)*pt*25.4/72+pad);if(face)this.faces.add(this.v.length-1);return y+e.h
 }
 shape(kind,fg,bg,x,y,w,h,stroke=.65){let e=this.part(kind,fg,bg);Object.assign(e,{x,y,w,h,stroke});return e}
 path(x,y,w,h,t,fg,bg=-1,stroke=.6){if(w<=0||h<=0||!Number.isFinite(x+y+w+h))throw Error('원본 경로 크기 오류');let e=this.shape(8,fg,bg,x,y,w,h,stroke);e.text=t;return e}
 segment(x1,y1,x2,y2,fg,stroke=.6){let e=this.shape(3,fg,-1,Math.min(x1,x2),Math.min(y1,y2),Math.abs(x2-x1),Math.abs(y2-y1),stroke);e.align=(x2<x1?1:0)|(y2<y1?2:0);return e}
}
function drawInk(p,q){
 const w=p.w,span=q.hi-q.lo,c=(q.now-q.lo)/span,g=(q.goal-q.lo)/span,current=number(q.now)+q.unit,goal=number(q.goal)+q.unit,nowText=q.a+' '+current,goalText=q.b+' '+goal,gap=q.goal-q.now,delta=gap===0?'목표 달성':(gap>0?'남은 ':'초과 ')+number(Math.abs(gap))+q.unit;
 const mm=w/660,pt=mm*72/25.4,both=q.mode===2,stack=both&&(w<105||nowText.length>8||delta.length>11),separate=stack||!both;
 const textRow=(x,y,width,s,size,align=0,bold=false)=>p.text(x,y,Math.max(.8,width),s,Math.max(5,Math.min(28,size)*(bold?q.headingPct:q.textPct)/100),bold,ink17,align,1.21,.32,0,true);
 let head=textRow(0,mm*38,w,q.title,Math.max(11,pt*34),0,true),legend=separate?w:w*.53,sub=textRow(0,Math.max(head+.6,mm*96),legend,q.prompt,Math.max(7,17*pt)),meta=textRow(0,Math.max(sub+.35,mm*123),legend,goalText+'  ·  '+nowText,Math.max(7,15*pt));p.v[1].data=encodeMeasure(q);
 let rulerBottom=meta;
 const path=(x,y,width,height,data,sw,fill=false)=>p.path(x,y,width,height,data,fill?-1:ink17,fill?ink17:-1,Math.max(.23,sw*(fill?1:q.linePct/100)));
 const n=a=>String(clamp(lround(a),0,1000));
 if(q.mode!==1){
  const left=separate?w*.065:mm*49,len=separate?w*.87:mm*441,scale=len/441,yp=Math.max(meta+1,164*mm),barH=Math.max(2.2,18*scale),rulerY=yp+Math.max(15,91*scale),sw=scale*72/25.4;
  const box=(x,y,width,h,fill)=>path(x,y,Math.max(.01,width),h,'M 0 0 L 1000 0 L 1000 1000 L 0 1000 Z',3.4*sw,fill);
  const fillStart=Math.min(c,g),fillWidth=Math.abs(c-g);box(left,yp,Math.max(c,g)*len,barH,false);
  if(fillWidth>0)path(left+len*fillStart,yp,Math.max(.01,len*fillWidth),barH,'M 0 0 L 500 0 L 500 1000 L 0 1000 Z M 750 0 L 875 0 L 875 1000 L 750 1000 Z M 940 0 L 1000 0 L 1000 1000 L 940 1000 Z',.3,true);
  if(c>g)path(left,yp-.45,len,barH+.9,'M '+n(g*1000)+' 0 L '+n(g*1000)+' 1000',3*sw);
  let guides='';for(let xx of [0,c])for(let i=0;i<6;i++){let x=n(xx*1000);guides+='M '+x+' '+n(169*i)+' L '+x+' '+n(169*i+65)+' '}
  path(left,yp+barH+1,len,rulerY-yp-barH-1.7,guides,2.6*sw);
  const arrows=c>.245&&c*441>current.length*17+64,arrow=arrows?'M 69 500 L 319 500 M 115 0 L 69 500 L 115 1000 M 681 500 L 931 500 M 885 0 L 931 500 L 885 1000':'M 0 500 L 1000 500 M 920 0 L 1000 500 L 920 1000';
  if(c>0&&(!arrows||current.length<=3))path(left,(yp+barH+rulerY)*.5-5*scale,len*c,10*scale,arrow,3*sw);
  let dx=arrows?left:left+c*len+1,ww=arrows?len*c:Math.max(3,left+len-dx);if(!arrows&&c>.65){dx=left;ww=len*c*.78}
  if(!arrows&&c>.65&&c>0){p.last.x=left+c*len*.84;p.last.w=c*len*.16}
  let y=textRow(dx,0,ww,current,Math.max(6,15*sw),arrows?1:0);p.last.y=(yp+barH+rulerY-y)*.5;
  const h=Math.max(7.8,46*scale);box(left,rulerY,len,h,false);let ticks='';for(let k=1;k<q.steps*5;k++){let x=n(1000*k/(q.steps*5));ticks+='M '+x+' 0 L '+x+(k%5?' 400 ':' 1000 ')}
  path(left,rulerY,len,h*.326,ticks,2.3*sw);let count=1;
  for(let k=Math.min(q.steps,6);k>1;k--){if(q.steps%k||(q.hi-q.lo)%k)continue;let digits=0;for(let j=0;j<=k;j++)digits=Math.max(digits,number(q.lo+trunc((q.hi-q.lo)/k)*j).length);if((digits*1.14+.6)*(k+1)<29){count=k;break}}
  for(let k=0;k<=count;k++){let cell=len/(count+1),cx=left+len*k/count,label=number(q.lo+trunc((q.hi-q.lo)/count)*k),tw=cell,xx=clamp(cx-tw*.5,left+.7,left+len-tw-.7),align=k===0?0:k===count?2:1;let th=textRow(xx,0,tw,label,Math.max(5,12*sw),align);p.last.y=rulerY+h*.68-th*.5}
  rulerBottom=textRow(left,rulerY+h+1.7,len,q.caption,Math.max(7,16*sw),1)
 }
 if(q.mode!==0){
  const a=separate?clamp(w/550,.115,.29):mm,unit=a*72/25.4,x=separate?w*.52:551*mm,top=separate?rulerBottom+3:Math.max(44*mm,head-44*mm),length=210*a,bottom=top+length,yc=bottom-c*length,yg=bottom-g*length;
  const shape='M 205 859 L 205 40 C 205 0 564 0 564 40 L 564 859 C 974 924 513 1000 154 952 C 0 924 26 888 205 859 Z',z=n((yc-top+4*a)/(249*a)*1000),solid='M 205 859 L 205 '+z+' L 564 '+z+' L 564 859 C 974 924 513 1000 154 952 C 0 924 26 888 205 859 Z';
  path(x-15*a,top-4*a,39*a,249*a,solid,.3,true);path(x-15*a,top-4*a,39*a,249*a,shape,3.65*unit);let marks='';for(let k=1;k<q.steps*5;k++){let y=n(1000*k/(q.steps*5));marks+='M 1000 '+y+' L '+(k%5?'580 ':'0 ')+y+' '}
  path(x-5*a,top,12*a,length,marks,2.2*unit);let mid=(yc+yg)*.5,labelY=separate?mid:clamp(mid,Math.max(meta+2,top+6*a),Math.max(meta+2,164*mm-10*mm)),by=Math.min(yc,yg,labelY),bh=Math.max(.4,Math.max(yc,yg,labelY)-by),yy=y=>n((y-by)*1000/bh);
  let bracket='M 1000 '+yy(yg)+' L 655 '+yy(yg)+' L 655 '+yy(yc)+' L 1000 '+yy(yc)+' M 655 '+yy(mid)+' L 370 '+yy(mid)+' L 370 '+yy(labelY)+' L 0 '+yy(labelY);
  path(x-57*a,by,29*a,bh,bracket,3*unit);let leaders=p.v.length;path(x+14*a,yc-.15,16*a,.3,'M 0 500 L 1000 500',3*unit);let h=textRow(0,0,x-65*a,delta,Math.max(6,15*unit),2);p.last.y=Math.max(0,labelY-h*.5);
  let tx=x+34*a,nowIndex=p.v.length,nowH=textRow(tx,0,w-tx,nowText,Math.max(6,14*unit)),goalH=textRow(tx,0,w-tx,goalText,Math.max(6,14*unit));
  let goalAbove=yg<=yc,minGap=(goalH+nowH)*.5+Math.max(1,4*a),spread=Math.max(0,minGap-Math.abs(yg-yc))*.5,gy=yg+(goalAbove?-spread:spread),cy=yc+(goalAbove?spread:-spread),lift=Math.max(0,goalH*.5-gy,nowH*.5-cy);gy+=lift;cy+=lift;p.v[nowIndex].y=cy-nowH*.5;p.v[nowIndex+1].y=gy-goalH*.5;
  let line=p.v[leaders];line.y=Math.min(yc,yg,cy,gy);line.h=Math.max(.3,Math.max(yc,yg,cy,gy)-line.y);
  let leader=(level,label)=>{let start=n((level-line.y)*1000/line.h),end=n((label-line.y)*1000/line.h);return 'M 0 '+start+' L 250 '+start+' L 800 '+end+' L 1000 '+end};line.text=leader(yg,gy)+' '+leader(yc,cy);
 }
}
function drawOld(p,q){
 const w=p.w,span=q.hi-q.lo,at=(q.now-q.lo)/span,to=(q.goal-q.lo)/span,low=number(q.lo),high=number(q.hi);
 const text=(x,y,width,s,pt,bold,color,align)=>p.text(x,y,width,s,pt,bold,color,align);
 let y=text(0,0,w,q.title,(w<75?10:13)*q.headingPct/100,true,dark,1)+1.4;
 let status=q.a+' '+number(q.now)+q.unit+'   ·   '+q.b+' '+number(q.goal)+q.unit;
 y=text(0,y,w,status,(w<75?8.3:10)*q.textPct/100,true,teal,1)+3;
 const box=(x,t,dx,dy,fg,bg,k=1)=>p.shape(k,fg,bg,x,t,dx,dy);let both=q.mode===2,h=clamp(w*.245,36,52),start=y,rw=both?w-(w<95?11:22):w,bottom=y;
 if(q.mode!==1){let divisions=1;for(let parts=Math.min(5,q.steps);parts>=2;parts--){if(q.steps%parts||(q.hi-q.lo)%parts)continue;let digits=0;for(let i=0;i<=parts;i++)digits=Math.max(digits,number(q.lo+trunc((q.hi-q.lo)/parts)*i).length);if((digits*1.62+.9)*(parts+1)<27){divisions=parts;break}}
 let x=divisions>1?Math.min(5,rw/(2*(divisions+1))):1.2,len=rw-2*x,t=y+(both?h*.30:2);box(x,t,len,6,-1,soft);if(q.now>q.lo)box(x,t,Math.max(.05,len*at),6,-1,teal);box(x,t,len,6,dark,-1);
 for(let j=0;j<=q.steps;j++){let xx=x+len*j/q.steps;p.segment(xx,t+6,xx,t+((j===0||j===q.steps||!(j%trunc(q.steps/divisions)))?9.5:8),dark,.55)}p.segment(x+to*len,t-1.6,x+to*len,t+7.2,rust,1.5);
 if(divisions===1){let a=text(0,t+10,rw*.49,low,8*q.textPct/100,true,dark,0),b=text(rw*.51,t+10,rw*.49,high,8*q.textPct/100,true,dark,2);bottom=Math.max(a,b)}else for(let i=0;i<=divisions;i++){let cx=x+len*i/divisions,value=number(q.lo+trunc((q.hi-q.lo)/divisions)*i);bottom=Math.max(bottom,text(cx-x,t+10,2*x,value,8*q.textPct/100,true,dark,1))}
 }
 if(q.mode!==0){let x=both?w-(w<95?5:11):w*.5,r=3.9,t=start+1.5,l=h-9;box(x-1.95,t,3.9,l+1,-1,soft);if(q.now>q.lo)box(x-1.95,t+l*(1-at),3.9,l*at+1,-1,teal);box(x-1.95,t,3.9,l+1,dark,-1);
 for(let j=0;j<=q.steps;j++){let yy=t+l*j/q.steps;p.segment(x+1.95,yy,x+((j===0||j===q.steps||!(j%5))?4.2:3),yy,dark,.5)}box(x-r,t+l-1,2*r,2*r,dark,teal,2);p.segment(x-4.3,t+l*(1-to),x+4.3,t+l*(1-to),rust,1.5);bottom=Math.max(bottom,t+l+2*r);if(!both){let tw=x-5;bottom=Math.max(bottom,text(0,t+l-3,tw,low,8*q.textPct/100,true,dark,2));text(0,t,tw,high,8*q.textPct/100,true,dark,2)}
 }
 let delta=Math.abs(q.now-q.goal),result=(q.now===q.goal?'목표 도달':q.now<q.goal?'남은 양  ':'목표 초과  ')+(delta?number(delta)+q.unit:'');if(q.lo===0&&q.now/q.goal<10000)result+='    ·    달성률 '+number(lround(q.now*10000/q.goal))+'%';
 text(0,bottom+2,w,result,(w<75?8.4:10)*q.textPct/100,true,rust,1);p.v[1].data=encodeMeasure(q);for(let e of p.v)if(e.kind&&e.fg>=0)e.stroke*=q.linePct/100;
}
function drawCountdown(p,q){
 const w=p.w,wide=w>=110,black=ink17,d=Math.min(wide?w*.413:w*.89,128),cx=wide?w*.566:w*.5,txt=(x,y,width,t,pt,align=0,bold=false)=>p.text(x,y,width,t,pt,bold,black,align,1.56,.5,2,true);
 let label='남은 '+q.minutes+'분',pt=clamp(w*.072,7.4,12),h0=txt(0,0,w,q.title,wide?18:11,0,true),h1=txt(0,h0+1,wide?.32*w:w,q.subject,pt),h2=txt(0,wide?Math.max(h1+3,.21*w):h1+1,wide?.30*w:w,label,pt,wide?1:0,true);
 const cy=(wide?Math.max(.075*w,h0+1):h2+1.8)+d*.5,left=cx-d*.5,top=cy-d*.5,circle=(radius,fg,bg,pen)=>p.shape(2,fg,bg,cx-radius*d,cy-radius*d,2*radius*d,2*radius*d,pen),pen=clamp(d/40,.68,2.35);
 circle(.5,black,0xffffff,pen);circle(.462,black,-1,pen*.6);
 const rad=Math.PI/30,coord=n=>String(lround(n)),pt2=(x,y)=>coord(x)+' '+coord(y),polar=(a,r)=>pt2(500-r*Math.sin(a),500-r*Math.cos(a));
 if(q.minutes){let path='M 500 500 L 500 220 ';for(let k=0;k<q.minutes;k+=15){let a=k*rad,b=Math.min(k+15,q.minutes)*rad,r=280,v=r*4/3*Math.tan((b-a)/4);path+='C '+pt2(500-r*Math.sin(a)-v*Math.cos(a),500-r*Math.cos(a)+v*Math.sin(a))+' '+pt2(500-r*Math.sin(b)+v*Math.cos(b),500-r*Math.cos(b)-v*Math.sin(b))+' '+polar(b,r)+' '}p.path(left,top,d,d,path+'Z',-1,black,.45)}
 let ticks='';for(let k=0;k<60;k++)ticks+='M '+polar(rad*k,309)+' L '+polar(rad*k,k%5?298:275)+' ';p.path(left,top,d,d,ticks,black,-1,pen*.66);
 for(let i=0;i<60;i+=5){let x=cx-.372*d*Math.sin(rad*i),y=cy-.372*d*Math.cos(rad*i),f=clamp(d*.151,5.55,12.5),bottom=txt(x-.074*d,y,.148*d,String(i),f,1,true);p.last.y=y-(bottom-y)*.5+.12}
 let a=rad*q.minutes,hand='M 500 500 L '+polar(a,290);if(q.minutes)p.path(left,top,d,d,hand,0xffffff,-1,pen*2.1);p.path(left,top,d,d,hand,black,-1,pen*1.03);circle(.024,-1,black,.45);
 for(let i=0;i<2;i++){let y=cy+(i?.135:-.38)*d,stop=(.823*w-left)*1000/d;if(wide){p.path(left,top,.823*w-left,d,i?'M '+coord(807000/stop)+' 565 L '+coord(928000/stop)+' 635 L 1000 635':'M '+coord(657000/stop)+' 229 L '+coord(867000/stop)+' 120 L 1000 120',black,-1,pen*.57);let end=txt(.835*w,y,.165*w,i?'1분 눈금':'5분 눈금',pt*.9);p.last.y=y-(end-y)*.5}else{p.path(w*(.18+.5*i),cy+d*.5+.45,w*.14,.5,'M 0 500 L 1000 500',black,-1,pen*.62);txt(w*.5*i,cy+d*.5+1,w*.5,i?'1분 눈금':'5분 눈금',7,1)}}
 p.v[1].data=encodeMeasure(q)
}
export function buildMeasure(q,w){validateMeasure(q,w);let p=new Plan(w);if(q.kind==='V22')drawCountdown(p,q);else if(q.inkStyle)drawInk(p,q);else drawOld(p,q);return p}

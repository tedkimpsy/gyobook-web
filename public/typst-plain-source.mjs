import {dimensions,itemFont,nativeTypo,itemMeta} from './gyo.mjs';
import {runningElements} from './running-bands.mjs';
import {assertOrdinaryReview} from './export-policy.mjs';
const allowMeta=new Set(['GYO_FOLIO','GYO_LAYOUT','GYO_LAYOUT_H','GYO_SHEET','GYO_SHEET_H','GYO_FONT','GYO_TYPO','GYO_SIZED','GYO_GAP','GYO_KWORD','GYO_HEAD','GYO_FOOTER']);
const str=x=>JSON.stringify(String(x).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,''));
const num=x=>{if(!Number.isFinite(x))throw Error('잘못된 좌표');return Number(x.toFixed(8)).toString()};
const mm=x=>num(x)+'mm',pt=x=>num(x)+'pt',color=c=>c<0?'none':'rgb('+str(c.toString(16).padStart(6,'0'))+')',stroke=e=>e.fg<0?'none':pt(e.stroke)+'+'+color(e.fg);
export function typstSourceCapability(d){try{assertOrdinaryReview(d);if(d.meta.rows.some(r=>!allowMeta.has(r.k)))throw Error('편집 가능한 Typst 원고에서 아직 지원하지 않는 문서 구조가 있습니다.');for(let [i,e] of d.items.entries()){if(![0,1,2,3,4,5,6,7].includes(e.kind))throw Error('편집 가능한 원고에서 아직 지원하지 않는 도형·수식·차트가 있습니다.');if(e.kind===0&&e.text.includes('\t'))throw Error('탭 문자는 원고 내보내기에서 아직 지원하지 않습니다.');if(e.kind===0&&itemFont(d,i)!=='Pretendard')throw Error('이 원고는 현재 Pretendard 글꼴만 지원합니다.');if(e.kind===0&&/\p{Extended_Pictographic}/u.test(e.text))throw Error('이모지 원고는 추가 검증이 필요합니다.');if(e.kind===5&&!d.images[Number(e.data)-1])throw Error('이미지 출처 오류');if(e.group>0&&e.data==='textbook:block:1')throw Error('복합 블록은 편집 가능한 원고 출력 추가 검증이 필요합니다.')}return {enabled:true,reason:''}}catch(e){return {enabled:false,reason:e.message}}}
export function editableTypstSource(d,measure){let cap=typstSourceCapability(d);if(!cap.enabled)throw Error(cap.reason);let lines=['// Gyobook optional editable Typst source, pre-positioned text and native shapes.','#set text(font:"Pretendard",lang:"ko",top-edge:"cap-height",bottom-edge:"baseline")'],assets=new Map(),last=null,used=new Set();
 let emit=(x,y,object)=>lines.push('#place(top+left,dx:'+mm(x)+',dy:'+mm(y)+','+object+')');
 for(let pg=0;pg<d.pages;pg++){let dim=dimensions(d,pg),land=dim.w>dim.h;if(last===null||last!==land)lines.push('#set page(paper:"a4",flipped:'+land+',margin:0mm)');else lines.push('#pagebreak()');last=land;lines.push('#box(width:0pt,height:0pt)');
 let all=[...d.items,...runningElements(d,pg)];for(let [i,e] of all.entries()){if(e.page!==pg||!(e.w>0&&(e.h>0||[3,4].includes(e.kind))||[3,4].includes(e.kind)&&e.h>0))continue;let x=e.x,y=e.y,w=e.w,h=e.h,bg=color(e.bg),fg=color(e.fg),st=stroke(e),obj;
 if(e.kind===0){let rows=measure(e,i<d.items.length?i:-1,d),ty=nativeTypo(d,i,e),align=['left','center','right'][e.align]??'left';if(!Array.isArray(rows))throw Error('줄바꿈을 확인할 수 없습니다.');for(let [r,row] of rows.entries()){if(!row)continue;let top=y+(r*e.step*e.pt+.12*e.pt)*25.4/72;let tracking=ty.tracking==='normal'?'':',tracking:'+ty.tracking;emit(x,top,'block(width:'+mm(w)+',align('+align+',context {let t=box(text(size:'+pt(e.pt)+',weight:'+Number(ty.weight)+tracking+',fill:'+fg+','+str(row)+'));let m=measure(t).width;if m>'+mm(w)+' {scale(x:'+mm(w)+'/m*100%,reflow:true,t)} else {t}}))')}continue}
 if(e.kind===5){let index=Number(e.data)-1,im=d.images[index],ext=im.mime==='image/png'?'png':'jpg',name='images/picture-'+String(index+1).padStart(4,'0')+'.'+ext;if(!assets.has(name))assets.set(name,im.bytes);obj='image('+str(name)+',width:'+mm(w)+',height:'+mm(h)+',fit:"stretch")';}
 else if([1,2,6].includes(e.kind))obj=(e.kind===2?'ellipse':'rect')+'(width:'+mm(w)+',height:'+mm(h)+',fill:'+bg+',stroke:'+st+(e.kind===6?',radius:'+mm(Math.min(w/2,h/2,2.5)):'')+')';
 else if(e.kind===7){let [x0,x1]=e.align&1?[w,0]:[0,w],[y0,y1]=e.align&2?[h,0]:[0,h];obj='polygon(('+mm(x0)+','+mm(y0)+'),('+mm(x1)+','+mm(y0)+'),('+mm(x0)+','+mm(y1)+'),fill:'+bg+',stroke:'+st+')'}
 else{let vx=w,vy=h;if(e.align&1){vx=-w;x+=w}if(e.align&2){vy=-h;y+=h}if(e.kind===3&&e.align&4&&e.fg>=0)st='(paint:'+fg+',thickness:'+pt(e.stroke)+',dash:(0.76mm,0.73mm))';if(e.kind===4){let a=Math.atan2(vy,vx);for(let t of [-.44,.44])emit(x+vx,y+vy,'line(end:('+mm(-1.35*Math.cos(a+t))+','+mm(-1.35*Math.sin(a+t))+'),stroke:'+st+')')}obj='line(end:('+mm(vx)+','+mm(vy)+'),stroke:'+st+')'}
 emit(x,y,obj)
 }}
 return {source:lines.join('\n')+'\n',assets};
}

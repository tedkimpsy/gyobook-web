import fs from 'node:fs';
export function imageSize(bytes){
 let b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 if(b.length>16000000)throw Error('PNG 또는 JPEG · 최대 16 MB');
 let w,h,mime;if(b.length>=24&&b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71&&b[12]===73&&b[13]===72&&b[14]===68&&b[15]===82){w=v.getUint32(16);h=v.getUint32(20);mime='image/png'}
 else if(b.length>4&&b[0]===255&&b[1]===216){let p=2;while(p+4<b.length){if(b[p++]!==255)continue;while(b[p]===255)p++;let code=b[p++];if(code===217||code===218)break;if(code===1||code>=208&&code<=215)continue;if(p+2>b.length)break;let n=v.getUint16(p);if(n<2||p+n>b.length)break;if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(code)&&n>=7){h=v.getUint16(p+3);w=v.getUint16(p+5);mime='image/jpeg';break}p+=n}}
 if(!w||!h||w*h>24000000)throw Error('PNG 또는 JPEG · 최대 2,400만 화소');return {w,h,mime}
}
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const nativeNumber=n=>{let s=Number(n).toPrecision(15);if(s.includes('e')){let [x,a]=s.split('e');return x.replace(/\.?0+$/,'')+'e'+(Number(a)>=0?'+':'-')+String(Math.abs(Number(a))).padStart(2,'0')}return s.includes('.')?s.replace(/\.?0+$/,''):s};
const lineHeight=(pt,step,count)=>Math.max(4,(1.1+Math.max(0,count-1)*step)*pt*25.4/72+.25);
export async function arrangeAnnotation({image,rows,w=172,h=247},measure){
 if(!Array.isArray(rows)||rows.length!==3||!Number.isFinite(w)||w<72||w>257||!Number.isFinite(h)||h<62||h>297)throw Error('주석 배치 범위 오류');
 const img=imageSize(image),ratio=img.w/img.h,ht=Math.min(78,Math.max(62,w*.43)),panel=w*.52;if(ht>h+.001)throw Error('주석을 배치할 높이가 부족합니다.');
 const iw=Math.min(panel-4,(ht-4)*ratio),ih=iw/ratio;if(iw<3||ih<3)throw Error('그림의 가로세로 비율이 너무 큽니다.');
 for(let r of rows)if(!Number.isFinite(r.x)||r.x<0||r.x>1||!Number.isFinite(r.y)||r.y<0||r.y>1||[r.title,r.body].some(t=>typeof t!=='string'||t.length>600||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(t)))throw Error('주석 번호 위치 또는 문구를 확인하세요.');
 const count=rows.filter(r=>r.title!==''||r.body!=='').length;if(!count)throw Error('주석을 한 개 이상 입력하세요.');
 const pt=clamp(w/16,8,11.5),end=panel+w*.055,tx=end+9,span=w-tx,fields=[];
 for(let [i,r] of rows.entries())if(r.title||r.body){fields.push({id:i+':title',text:r.title,widthMM:span,pt,step:1.32,font:'Pretendard',weight:700,align:'left',wrapMode:'auto'},{id:i+':body',text:r.body.replaceAll('\r',''),widthMM:span,pt:pt*.9,step:1.32,font:'Pretendard',weight:400,align:'left',wrapMode:'auto'})}
 const measured=await measure(fields),map=new Map(measured.map(t=>[t.id,t.rows.map(r=>r.text)]));
 for(let f of fields)if(!map.has(f.id))throw Error('주석 글자 측정 결과 누락');
 const items=Array.from({length:24},(_,idx)=>({page:0,kind:3,x:0,y:0,w:0,h:0,pt:11.5,step:1.55,stroke:.6,bold:0,align:0,fg:0xffffff,bg:-1,group:1,type:20,idx,data:'',text:''})),visualRows={};
 function box(j,kind,x,y,w,h,fg,bg=-1){Object.assign(items[j],{kind,x,y,w,h,fg,bg,stroke:.6,data:'',text:''});return items[j]}
 box(0,5,(panel-iw)*.5,(ht-ih)*.5,iw,ih,0).data='1';box(1,1,0,0,panel,ht,0xd3dcd9).stroke=.4;
 let row=0;for(let [i,r] of rows.entries()){let k=9+i*5,data=nativeNumber(r.x)+' '+nativeNumber(r.y);items[k].data=data;if(!r.title&&!r.body)continue;
 const ax=items[0].x+iw*r.x,ay=items[0].y+ih*r.y,step=ht/count,top=step*row+(step-Math.min(18,step))*.5,cy=top+2.3;
 box(k+1,3,ax,Math.min(cy,ay),end-ax,Math.abs(cy-ay),0x087769).align=cy<ay?2:0;let p=box(k,2,ax-1.35,ay-1.35,2.7,2.7,0xffffff,0x087769);p.data=data;p.stroke=1;
 function text(j,x,y,w,t,pt,bold,fg,lines){let q=box(j,0,x,y,w,lineHeight(pt,1.32,lines.length),fg);q.text=t;q.pt=pt;q.bold=+bold;q.step=1.32;visualRows[j]=lines;return q}
 text(k+2,end+1,cy-1.9,7,'0'+(i+1),9,true,0x087769,['0'+(i+1)]);
 const tl=r.title?map.get(i+':title'):[];if(tl.length>1)throw Error('주석 제목은 한 줄로 입력하세요.');
 const a=text(k+3,tx,top,span,r.title,pt,true,0x152824,tl);const by=r.title?top+a.h+1:top,bl=r.body?map.get(i+':body'):[];
 const b=text(k+4,tx,by,span,r.body,pt*.9,false,0x394641,bl);if(by+b.h>step*(row+1)-.4)throw Error('주석 설명을 지정된 영역에 맞게 줄이거나 단 너비를 넓혀 주세요.');row++;
 }
 return {items,images:[{bytes:image,mime:img.mime}],visualRows,w,ht,h,landscape:w>172}
}
export function annotationGyo(api,scene){let d=api.blank();d.items=scene.items;d.images=scene.images;d.tail='\n'+(scene.landscape?'GYO_LAYOUT_H 19 19 25 25 4 8 1\n':'')+scene.items.map((_,i)=>'GYO_BLOCK '+i+' -1020 0 0 -1').join('\n')+'\n';d.originalCount=-1;d.originalImageCount=-1;d.originalBytes=undefined;d.trailer=new Uint8Array();return api.serializeGyo(d)}
const col=c=>c<0?'none':'rgb("'+c.toString(16).padStart(6,'0').toUpperCase()+'")';
const quote=s=>'"'+String(s).replaceAll('\\','\\\\').replaceAll('"','\\"').replaceAll('\n','\\n').replace(/[\x00-\x08\x0b-\x1f]/g,'')+'"';
export function annotationTypst(scene,imageName='image.png'){
 const out=['#set page(paper:"a4",margin:0mm'+(scene.landscape?',flipped:true':'')+')','#set text(font:("Pretendard","Segoe UI Emoji"),lang:"ko",top-edge:"cap-height",bottom-edge:"baseline")','#box(width:0pt,height:0pt)'];
 for(let e of scene.items){let x=e.x,y=e.y,w=e.w,h=e.h,fg=col(e.fg),bg=col(e.bg),stroke=e.fg<0?'none':e.stroke+'pt+'+fg;
 if(e.kind===0){let lines=scene.visualRows[e.idx]??[];for(let [i,line] of lines.entries()){if(!line)continue;let top=y+(i*e.step*e.pt+.12*e.pt)*25.4/72,weight=e.bold?'"bold"':'"regular"';out.push('#place(top+left,dx:'+x+'mm,dy:'+top+'mm,block(width:'+w+'mm,align(left,context {let t=box(text(size:'+e.pt+'pt,weight:'+weight+',fill:'+fg+','+quote(line)+'));let m=measure(t).width; if m>'+w+'mm {scale(x:'+w+'mm/m*100%,reflow:true,t)} else {t}})))')}continue}
 let obj;if(e.kind===5)obj='image('+quote(imageName)+',width:'+w+'mm,height:'+h+'mm,fit:"contain")';else if(e.kind===1||e.kind===2)obj=(e.kind===1?'rect':'ellipse')+'(width:'+w+'mm,height:'+h+'mm,fill:'+bg+',stroke:'+stroke+')';else if(e.kind===3){if(e.align&1){x+=w;w=-w}if(e.align&2){y+=h;h=-h}obj='line(end:('+w+'mm,'+h+'mm),stroke:'+stroke+')'}else throw Error('unsupported annotation primitive');
 out.push('#place(top+left,dx:'+x+'mm,dy:'+y+'mm,'+obj+')');
 }return out.join('\n')+'\n'
}

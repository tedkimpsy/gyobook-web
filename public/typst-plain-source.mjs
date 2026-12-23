import {legacyChartPaint,legacyThemePlan} from './legacy-chart-theme.mjs';
import {sparkData,sparkPrimitives,validateSparkDocument} from './spark-model.mjs';
import {alignNativeBaseline} from './text-baseline.mjs';
import {canonicalPlainLinePlan,freezeNativeDiagramRows} from './korean-wrap.mjs';
import {dimensions,itemFont,nativeTypo,itemMeta,itemBlock} from './gyo.mjs';
import {runningElements} from './running-bands.mjs';
import {readRich,spans,PALETTE} from './rich-core.mjs';
import {hasRich,richOutputGuard} from './rich-render.mjs';
import {bundledPretendardAdvance} from './typst-source-font-advance.mjs';
import {makeNativeRichMeter} from './native-rich-height.mjs';
import {formulaTypst} from './formula.mjs';
import {assertOrdinaryReview} from './export-policy.mjs';
const allowMeta=new Set(['GYO_FOLIO','GYO_LAYOUT','GYO_LAYOUT_H','GYO_SHEET','GYO_SHEET_H','GYO_FONT','GYO_TYPO','GYO_SIZED','GYO_GAP','GYO_KWORD','GYO_HEAD','GYO_FOOTER']);
const str=x=>JSON.stringify(String(x).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,''));
const num=x=>{if(!Number.isFinite(x))throw Error('잘못된 좌표');return Number(x.toFixed(8)).toString()};
const mm=x=>num(x)+'mm',pt=x=>num(x)+'pt',color=c=>c<0?'none':'rgb('+str(c.toString(16).padStart(6,'0'))+')',stroke=e=>e.fg<0?'none':pt(e.stroke)+'+'+color(e.fg);
// Only the vetted diagram family carries this native marker pair. Retain
// ordinary-output protection before testing the representation of any group.
function approvedVectorRow(d,r){
 const e=d.items[r.id],m=/^visual:approved:(\d+)$/.exec(e?.data??''),t=r.line.trim().split(/\s+/);
 return !!(m&&t.length===6&&t[0]==='GYO_BLOCK'&&Number(t[1])===r.id&&(Number(m[1])===536&&Number(t[2])>=636&&Number(t[2])<=696&&Number.isInteger(+t[2]))&&t[3]==='0'&&Number.isFinite(Number(t[4]))&&Number(t[4])>=0&&t[5]==='-1'&&e.group>0&&e.type===0&&[0,8].includes(e.kind)&&e.idx===0)
}
// V diagrams and ordinary native composition groups store the actual editable
// scene as separate positioned text, shapes, and image references. Only admit
// known ordinary builders. A role-unknown group still cannot reach this path.
function ordinaryScenePart(d,i){
 const e=d.items[i],raw=itemMeta(d,i,'GYO_BLOCK');if(!e||!raw||e.group<=0||!Number.isInteger(e.idx))return false;
 const t=raw.trim().split(/\s+/),k=Math.abs(Number(t[2]));if(t.length!==6||t[0]!=='GYO_BLOCK'||Number(t[1])!==i||!Number.isInteger(k)||t[3]!=='0'||!Number.isFinite(Number(t[4]))||Number(t[4])<0||t[5]!=='-1'&&!(k>=1001&&k<=1061&&Number.isFinite(Number(t[5]))&&+t[5]>=0&&+t[5]<=100))return false;
 if(k>=1001&&k<=1061&&e.type===k-1000&&[0,1,2,3,4].includes(e.kind)&&e.idx>=0)return true;
 if(e.type!==0)return false;
 if(k===103&&[0,1,2,3].includes(e.kind)&&e.data==='')return true;
 if(k===680&&((e.kind===8&&e.idx>=68000&&e.idx<69000&&(e.data.startsWith('GRID680/1 ')||e.data===''))||(e.kind===0&&e.idx>=0&&(e.data===''||e.data==='GRID680/COVER'))))return true;
 if(k===78)return ((e.kind===8&&[707,708,709,712,714,715].includes(e.idx)||e.kind===3&&e.idx===713)||(e.kind===0&&[710,711].includes(e.idx)))&&e.data.startsWith('callout:2:');
 if(k===72)return [0,1,2,3,4,6,7,8].includes(e.kind)&&/^report:bands:[12](?: |$)/.test(e.data);
 if(k===86)return [0,1,2,3,4,6,7,8].includes(e.kind)&&/^mind:1:/.test(e.data);
 if(k<630||k>696||k===680)return false;
 if(e.kind===5)return /^\d+$/.test(e.data)&&!!d.images[Number(e.data)-1];
 if(![0,1,2,3,4,6,7,8].includes(e.kind))return false;
 return e.data==='textbook:block:1'||/^visual:reference:[12]$/.test(e.data)||e.kind===0&&(k===652&&/^V17\/1 /.test(e.data)||k===657&&/^V22\/1 /.test(e.data)||k===633&&e.data==='textbook:block:1:dialogue-marker');
}
function legacyRows(d,i,e,measure){
 const k=Math.abs(itemBlock(d,i)),char=[665,690].includes(k)&&!itemMeta(d,i,'GYO_KWORD');const fixedClinical=e.group>0&&e.type>=45&&e.type<=61&&e.type!==47&&e.type!==48&&k===1000+e.type;if((!char&&!fixedClinical)||typeof document==='undefined')return measure(e,i,d);
 const el=document.createElement('div'),ty=nativeTypo(d,i,e),z=e.pt*96/72;Object.assign(el.style,{position:'fixed',left:'-9999px',top:0,visibility:'hidden',boxSizing:'border-box',margin:0,padding:0,border:0,width:e.w*96/25.4+'px',fontFamily:'"Pretendard",sans-serif',fontWeight:ty.weight,fontSize:z+'px',letterSpacing:ty.tracking,lineHeight:String(e.step),textAlign:['left','center','right'][e.align]||'left',lineBreak:'strict',whiteSpace:'pre-wrap',wordBreak:char?'normal':'keep-all',overflowWrap:'anywhere'});el.textContent=e.text;document.body.append(el);
 try{let p=canonicalPlainLinePlan(el,{screen:true,x:e.x,y:e.y,w:e.w,h:e.h,pt:e.pt,step:e.step,nativeFixed:false,nativeWordBox:false,selective:false});if(p?.rows)return p.rows.map(r=>r.text);if(!char)return measure(e,i,d);freezeNativeDiagramRows(el);return el.textContent.split('\n')}finally{el.remove()}
}
const basicPath=e=>e.kind===8&&!e.type&&e.idx===0&&/^basic-shape:(?:110|111|432[0-9]|433[0-2])$/.test(e.data);
const packedPaint=e=>Number.isInteger(e.align)&&(e.align&~0x1ff)===0x434c00&&(e.align&255)<=100;
const pathFill=e=>e.bg<0?'none':!packedPaint(e)||(e.align&255)===100?color(e.bg):'rgb('+str(e.bg.toString(16).padStart(6,'0')+Math.floor(((e.align&255)*255+50)/100).toString(16).padStart(2,'0'))+')';
export function typstSourceCapability(d){try{assertOrdinaryReview(d);richOutputGuard(d);if(d.meta.keyMap.has('GYO_SPARK_CELL'))validateSparkDocument(d);if(d.meta.rows.some(r=>!allowMeta.has(r.k)&&!(r.k==='GYO_GENOGRAM'&&d.items[r.id]?.kind===5)&&!(r.k==='GYO_SPARK_CELL'&&sparkData(d,r.id))&&!(r.k==='GYO_FILL_COLUMN'&&ordinaryScenePart(d,r.id)&&d.items[r.id].type===31)&&!(['GYO_TEXT','GYO_TEXT2'].includes(r.k)&&d.items[r.id]?.kind===0)&&!(r.k==='GYO_BLOCK'&&(approvedVectorRow(d,r)||ordinaryScenePart(d,r.id)||(/^GYO_BLOCK\s+(\d+)\s+930\s+0\s+0\s+-1$/.test(r.line.trim())&&d.items[r.id]?.kind===9)||(/^GYO_BLOCK\s+(\d+)\s+-?931\s+0\s+(?:0|172)\s+-1$/.test(r.line.trim())&&d.items[r.id]?.kind===10)))))throw Error('편집 가능한 Typst 원고에서 아직 지원하지 않는 문서 구조가 있습니다.');for(let [i,e] of d.items.entries()){if(![0,1,2,3,4,5,6,7,8,9,10].includes(e.kind))throw Error('편집 가능한 원고에서 아직 지원하지 않는 도형·수식·차트가 있습니다.');if(e.kind===8){if(e.type!==0||e.align!==0&&!packedPaint(e)||e.w<=0||e.h<=0||(!e.data?e.idx!==0&&!ordinaryScenePart(d,i):!/^visual:approved:\d+$/.test(e.data)&&!basicPath(e)&&!ordinaryScenePart(d,i)))throw Error("이 벡터 도형 종류는 아직 편집용 원고로 내보낼 수 없습니다.");nativeCurve(e,"none","none")}if(e.kind===10&&(e.data!=='social:plot:1'||e.type||e.idx||e.w<33||e.h<30||e.w>297||e.h>297||!e.text.startsWith('SOCIAL1 ')))throw Error('차트 원본 형식 또는 물리 크기를 확인하세요.');if(e.kind===9){if(e.data!=='math:latex:1'||e.pt<4||e.pt>100||e.fg<0||e.fg>0xffffff||e.w<=0||e.h<=0)throw Error('수식의 입력 또는 크기가 잘못되었습니다.');formulaTypst(e.text)}if(e.kind===0&&hasRich(d,i)&&readRich(d,i).runs.some(r=>r.face&&r.face.toLowerCase()!=='pretendard'))throw Error('다른 부분 글꼴의 Typst 원고 출력은 추가 검증이 필요합니다.');if(e.kind===0&&e.text.includes('\t'))throw Error('탭 문자는 원고 내보내기에서 아직 지원하지 않습니다.');if(e.kind===0&&itemFont(d,i)!=='Pretendard')throw Error('이 원고는 현재 Pretendard 글꼴만 지원합니다.');if(e.kind===0&&/\p{Extended_Pictographic}/u.test(e.text))throw Error('이모지 원고는 추가 검증이 필요합니다.');if(e.kind===5&&!d.images[Number(e.data)-1])throw Error('이미지 출처 오류');if(e.group>0&&e.data==='textbook:block:1'&&!ordinaryScenePart(d,i))throw Error('복합 블록은 편집 가능한 원고 출력 추가 검증이 필요합니다.')}return {enabled:true,reason:''}}catch(e){return {enabled:false,reason:e.message}}}
const nativeCurve=(p,fill,st)=>{let src=p.text.trim().split(/\s+/),i=0,cmd=[],live=false;let pair=()=>{let x=Number(src[i++]),y=Number(src[i++]);if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>1000||y<0||y>1000)throw Error('차트 경로 좌표 오류');return '('+(p.w*x/1000).toFixed(6)+'mm,'+(p.h*y/1000).toFixed(6)+'mm)'};while(i<src.length){let op=src[i++];if(op==='M'){cmd.push('curve.move('+pair()+')');live=true}else if(op==='L'&&live)cmd.push('curve.line('+pair()+')');else if(op==='C'&&live)cmd.push('curve.cubic('+pair()+','+pair()+','+pair()+')');else if(op==='Z'&&live){cmd.push('curve.close(mode:"straight")');live=false}else throw Error('차트 경로 명령 오류')}return 'curve(fill:'+fill+',stroke:'+st+',fill-rule:"non-zero",'+cmd.join(',')+')'};
function chartNativeSource(e,parts,measure,emit){
 if(!Array.isArray(parts)||!parts.length||parts.length>18000)throw Error('차트 벡터 생성 오류');
 for(const p of parts){if(![0,1,2,3,8].includes(p.kind)||!['x','y','w','h','pt','stroke','step','align','fg','bg'].every(k=>Number.isFinite(p[k])))throw Error('차트 벡터 형식 오류');let x=e.x+p.x,y=e.y+p.y,w=p.w,h=p.h,fg=color(p.fg),bg=color(p.bg),st=stroke(p),obj;
  if(p.kind===0){let rows=p.idx===-1?[p.text]:measure(p,-1,null);if(!rows.length)continue;let em=p.pt*25.4/72,cy=y+Math.max(-.12,(h-(.99+(rows.length-1)*p.step)*em)*.5),align=['left','center','right'][p.align]??'left';for(let [r,row] of rows.entries()){if(!row)continue;let top=cy+(r*p.step*p.pt+.12*p.pt)*25.4/72;emit(x,top,'block(width:'+mm(w)+',align('+align+',context {let t=box(text(size:'+pt(p.pt)+',weight:'+(p.bold?700:400)+',fill:'+fg+','+str(row)+'));let m=measure(t).width;if m>'+mm(w)+' {scale(x:'+mm(w)+'/m*100%,reflow:true,t)} else {t}}))')}continue}
  if(p.kind===1||p.kind===2)obj=(p.kind===2?'ellipse':'rect')+'(width:'+mm(w)+',height:'+mm(h)+',fill:'+bg+',stroke:'+st+')';
  else if(p.kind===8){let cs=p.fg<0?'none':'(paint:'+fg+',thickness:'+pt(p.stroke)+',cap:"round",join:"round")';obj=nativeCurve(p,bg,cs)}
  else{let vx=w,vy=h;if(p.align&1){vx=-w;x+=w}if(p.align&2){vy=-h;y+=h}if(p.align&4&&p.fg>=0)st='(paint:'+fg+',thickness:'+pt(p.stroke)+',dash:(0.76mm,0.73mm))';obj='line(end:('+mm(vx)+','+mm(vy)+'),stroke:'+st+')'}
  emit(x,y,obj)
 }
}
function editableRichRows(d,i,e,ty){
 let m=readRich(d,i),rs=spans(m),mode=Number(itemMeta(d,i,'GYO_TYPO')?.trim().split(/\s+/)[2]||0)&15,baseWeight=mode===1?600:mode===2?500:mode===3?300:400;
 let cuts;if(e.group>0&&e.type===0&&e.idx===-1&&!e.data&&!/[\r\n]/.test(m.text))cuts=[m.text.length];else{let meter=makeNativeRichMeter(m.text,m.runs,m.base,itemFont(d,i),!!itemMeta(d,i,'GYO_KWORD'),{integerAdvances:ty.tracking!=='normal',weight:ty.weight,tracking:ty.tracking,groupAdvance:bundledPretendardAdvance});cuts=meter.rows(0,e.w)}
 let from=0,lines=[],peak=Math.max(e.pt,...m.runs.map(r=>r.size/100));
 for(let end of cuts){let to=end;if(m.text[to-1]==='\n')to--;let chunks=[];for(let r of rs){if(r.to<=from||r.from>=to)continue;let a=Math.max(from,r.from),b=Math.min(to,r.to);if(b<=a)continue;let t=str(m.text.slice(a,b));if(r.flags||r.shade||r.size||r.color>=0||r.face||r.marker>=0){let weight=(!!e.bold!==!!(r.flags&1))?700:(r.face&&baseWeight===300?400:baseWeight);let extra=(r.size?'size:'+pt(r.size/100)+',':'')+(r.color>=0?'fill:'+color(r.color)+',':'')+(r.face?'font:"Pretendard",':'');t='text('+extra+'weight:'+weight+','+t+')';if(r.flags&2)t='box(skew(ax:-12deg,origin:horizon+center,box('+t+')))';if(r.flags&4)t='underline(evade:false,'+t+')';if(r.flags&8)t='strike('+t+')';let marker=r.marker>=0?r.marker:PALETTE[r.shade];let opacity=r.marker>=0?r.opacity:100;if(marker>=0&&opacity>0){let hex=marker.toString(16).padStart(6,'0')+(opacity<100?Math.floor((opacity*255+50)/100).toString(16).padStart(2,'0'):'');t='highlight(fill:rgb('+str(hex)+'),'+t+')'}}
 chunks.push(t)}
 lines.push(chunks.join(' + '));from=end;
 }
 return {lines,peak};
}
// Native genogram export: retain the transparent curve layers as editable SVG
// markup inside the .typ file, emit labels as native editable Typst text, in order.
function drawFamily(svg,e,lines,emit,systemFonts){
 if(typeof svg!=='string'||svg.length>8000000)throw Error('가계도 엔진에서 벡터 원고를 받지 못했습니다.');
 const xml=new DOMParser().parseFromString(svg,'image/svg+xml'),root=xml.documentElement;
 if(root.localName!=='svg'||xml.querySelector('parsererror'))throw Error('가계도 벡터 형식 오류');
 const vb=root.getAttribute('viewBox').trim().split(/\s+/).map(Number);if(vb.length!==4||vb[0]!==0||vb[1]!==0||!(vb[2]>0&&vb[3]>0))throw Error('가계도 지면 크기 오류');
 const group=root.querySelector('g');if(!group)throw Error('가계도 도형이 없습니다.');
 const familyOpt=systemFonts&&/^Malgun Gothic,/.test(group.getAttribute('font-family')||'')?'font:("Malgun Gothic","Noto Sans KR","Pretendard"),':'';
 const dx=e.w/vb[2],dy=e.h/vb[3],unit=Math.min(dx,dy),ox=e.x+(e.w-vb[2]*unit)/2,oy=e.y+(e.h-vb[3]*unit)/2;
 const maxBox=mm(vb[2]*unit),maxH=mm(vb[3]*unit),serializer=new XMLSerializer(),id=lines.length,all=Array.from(group.children);
 if(all.length>18000)throw Error('가계도 요소 수 초과');
 emit(ox,oy,'rect(width:'+maxBox+',height:'+maxH+',fill:white,stroke:none)');
 let batch=[],layers=0;
 function flush(){if(!batch.length)return;const k='family-'+id+'-paths-'+(++layers),source='<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+vb.join(' ')+'" width="'+vb[2]+'" height="'+vb[3]+'"><g stroke-linecap="round" stroke-linejoin="round">'+batch.join('')+'</g></svg>';lines.push('// Editable vector markup: '+k,'#let '+k+' = '+str(source));emit(ox,oy,'image(bytes('+k+'),format:"svg",width:'+maxBox+',height:'+maxH+',fit:"stretch")');batch=[]}
 const allowed=new Set(['path','polyline','polygon','line','ellipse','rect','circle']);
 for(let n of all){if(n.localName!=='text'){if(!allowed.has(n.localName)||n.childNodes.length||[...n.attributes].some(a=>!['d','points','x','y','cx','cy','rx','ry','r','x1','x2','y1','y2','width','height','fill','stroke','fill-rule','stroke-width','stroke-dasharray','stroke-dashoffset','stroke-linecap','stroke-linejoin'].includes(a.name)||/url\s*\(|[<>]/i.test(a.value)))throw Error('가계도 도형 방식이 지원되지 않습니다.');batch.push(serializer.serializeToString(n));continue}
 flush();let x=Number(n.getAttribute('x')),y=Number(n.getAttribute('y')),size=Number(n.getAttribute('font-size')),weight=Number(n.getAttribute('font-weight')||400),fc=n.getAttribute('fill'),anchor=n.getAttribute('text-anchor')||'start',t=n.textContent;
 if(![x,y,size,weight].every(Number.isFinite)||size<=0||!/^#[0-9a-f]{6}$/i.test(fc)||!['start','middle','end'].includes(anchor)||n.children.length)throw Error('가계도 글자 배치 형식이 올바르지 않습니다.');
 const text='box(text('+familyOpt+'top-edge:"baseline",bottom-edge:"baseline",size:'+mm(size*unit)+',weight:'+weight+',fill:rgb('+str(fc.slice(1))+'),'+str(t)+'))',mult=anchor==='middle'?'.5':anchor==='end'?'1':'0';
 emit(ox+x*unit,oy+y*unit,'context {let z='+text+';move(dx:-measure(z).width*'+mult+',z)}')
 }flush()
}
export function editableTypstSource(d,measure,chartParts={},familyParts={},systemFonts=false){let cap=typstSourceCapability(d);if(!cap.enabled)throw Error(cap.reason);let lines=['// Gyobook optional editable Typst source, pre-positioned text and native shapes.','#set text(font:"Pretendard",lang:"ko",top-edge:"cap-height",bottom-edge:"baseline")'],assets=new Map(),last=null,used=new Set();
 let emit=(x,y,object)=>lines.push('#place(top+left,dx:'+mm(x)+',dy:'+mm(y)+','+object+')');
 for(let pg=0;pg<d.pages;pg++){let dim=dimensions(d,pg),land=dim.w>dim.h;if(last===null||last!==land)lines.push('#set page(paper:"a4",flipped:'+land+',margin:0mm)');else lines.push('#pagebreak()');last=land;lines.push('#box(width:0pt,height:0pt)');
 let groupTag=null;const themes=legacyThemePlan(d);let all=[...d.items,...runningElements(d,pg)];for(let [i,e] of all.entries()){if(e.page!==pg||!(e.w>0&&(e.h>0||[3,4].includes(e.kind))||[3,4].includes(e.kind)&&e.h>0))continue;let decals=[];if(i<d.items.length&&ordinaryScenePart(d,i)&&e.type>=24&&e.type<=33){let theme=legacyChartPaint(d,i,themes);e=theme.base;decals=theme.decorations}
 let x=e.x,y=e.y,w=e.w,h=e.h,bg=color(e.bg),fg=color(e.fg),st=stroke(e),obj;
 if(ordinaryScenePart(d,i)){const t=itemMeta(d,i,'GYO_BLOCK').trim().split(/\s+/),tag='group '+e.group+' / builder '+Number(t[2]);if(groupTag!==tag){lines.push('// '+tag);groupTag=tag}}
 if(e.kind===0&&e.bg>=0&&!(i<d.items.length&&sparkData(d,i)))emit(x,y,'rect(width:'+mm(w)+',height:'+mm(h)+',fill:'+bg+',stroke:none)')
 if(e.kind===0&&i<d.items.length&&sparkData(d,i)){let ps=sparkPrimitives(sparkData(d,i),w,h);for(let p of ps){let qx=x+p.x,qy=y+p.y;if(p.kind===2)emit(qx,qy,'ellipse(width:'+mm(p.w)+',height:'+mm(p.h)+',fill:'+color(p.bg)+',stroke:'+stroke(p)+')');else{let vx=p.w,vy=p.h;if(p.align&1){qx+=vx;vx=-vx}if(p.align&2){qy+=vy;vy=-vy}emit(qx,qy,'line(end:('+mm(vx)+','+mm(vy)+'),stroke:'+stroke(p)+')')}}continue}
 if(e.kind===0&&i<d.items.length&&Math.abs(itemBlock(d,i))===680){if(e.data==='GRID680/COVER'||!e.text.trim())continue;if(hasRich(d,i))throw Error('부분 서식이 있는 표 셀은 추가 검증이 필요합니다.');let el=document.createElement('div'),ty=nativeTypo(d,i,e);el.textContent=e.text;Object.assign(el.style,{position:'fixed',left:'-9999px',top:0,visibility:'hidden',width:w*96/25.4+'px',height:h*96/25.4+'px',fontFamily:'"Pretendard",sans-serif',fontSize:e.pt*96/72+'px',fontWeight:ty.weight,letterSpacing:ty.tracking,textAlign:['left','center','right'][e.align]||'left',wordBreak:'keep-all',lineBreak:'strict',lineHeight:String(e.step),whiteSpace:'pre-wrap'});el.dataset.cellInk='1';el.dataset.cellInkGeometry=[w,h,e.pt,e.step,x,y].join(',');document.body.append(el);try{alignNativeBaseline(el);if(!el.dataset.cellInkPlan)throw Error('표의 잉크 기준선을 확인하지 못했습니다.');for(let r of JSON.parse(el.dataset.cellInkPlan)){let just=['left','center','right'][e.align]||'left',label=str(e.text.slice(r.start,r.end));emit(x,y+r.y*25.4/72,'block(width:'+mm(w)+',align('+just+',box(text(top-edge:"baseline",bottom-edge:"baseline",size:'+pt(e.pt)+',weight:'+Number(ty.weight)+',fill:'+fg+','+label+'))))')}}finally{el.remove()}continue}
 if(e.kind===5&&i<d.items.length&&itemMeta(d,i,'GYO_GENOGRAM')){drawFamily(familyParts[i],e,lines,emit,systemFonts);continue}
 if(e.kind===10){let name='charts/chart-'+String(i+1).padStart(4,'0')+'.social';assets.set(name,new TextEncoder().encode(e.text));chartNativeSource(e,chartParts[i],measure,emit);continue}
 if(e.kind===0&&i<d.items.length&&hasRich(d,i)){let ty=nativeTypo(d,i,e),m=editableRichRows(d,i,e,ty),align=['left','center','right'][e.align]??'left',tracking=ty.tracking==='normal'?'':',tracking:'+ty.tracking;for(let [r,row] of m.lines.entries()){if(!row)continue;let top=y+(r*e.step*m.peak+.12*e.pt)*25.4/72;emit(x,top,'block(width:'+mm(w)+',align('+align+',context {let t=box(text(size:'+pt(e.pt)+',weight:'+Number(ty.weight)+tracking+',fill:'+fg+','+row+'));let m=measure(t).width;if m>'+mm(w)+' {scale(x:'+mm(w)+'/m*100%,reflow:true,t)} else {t}}))')}continue}
 if(e.kind===0){let rows=e.group>0&&e.type===0&&e.idx===-1&&!e.data&&!/[\r\n]/.test(e.text)?[e.text]:legacyRows(d,i<d.items.length?i:-1,e,measure),ty=nativeTypo(d,i,e),align=['left','center','right'][e.align]??'left';if(!Array.isArray(rows))throw Error('줄바꿈을 확인할 수 없습니다.');for(let [r,row] of rows.entries()){if(!row)continue;let top=y+(r*e.step*e.pt+.12*e.pt)*25.4/72;let tracking=ty.tracking==='normal'?'':',tracking:'+ty.tracking;emit(x,top,'block(width:'+mm(w)+',align('+align+',context {let t=box(text(size:'+pt(e.pt)+',weight:'+Number(ty.weight)+tracking+',fill:'+fg+','+str(row)+'));let m=measure(t).width;if m>'+mm(w)+' {scale(x:'+mm(w)+'/m*100%,reflow:true,t)} else {t}}))')}continue}
 if(e.kind===9){let math=formulaTypst(e.text),align=['left','center','right'][e.align]??'center',iw=mm(Math.max(w-2.5,.1)),ih=mm(Math.max(h-2.5,.1));obj='block(width:'+mm(w)+',height:'+mm(h)+',inset:1.25mm,align('+align+'+horizon,context {let t=box(text(font:("Cambria Math","New Computer Modern Math"),size:'+pt(e.pt)+',fill:'+fg+',$ '+math+' $));let m=measure(t);let s=calc.min(100%,'+iw+'/calc.max(0.01pt,m.width)*100%,'+ih+'/calc.max(0.01pt,m.height)*100%);scale(x:s,y:s,reflow:true,t)}))';}
 else if(e.kind===8){let cs=e.fg<0?'none':'(paint:'+fg+',thickness:'+pt(e.stroke)+((basicPath(e)||e.data.startsWith('callout:2:'))?',cap:"round",join:"round")':',cap:"butt",join:"miter")');obj=nativeCurve(e,pathFill(e),cs)}
 else if(e.kind===5){let index=Number(e.data)-1,im=d.images[index],ext=im.mime==='image/png'?'png':'jpg',name='images/picture-'+String(index+1).padStart(4,'0')+'.'+ext;if(!assets.has(name))assets.set(name,im.bytes);obj='image('+str(name)+',width:'+mm(w)+',height:'+mm(h)+',fit:"stretch")';}
 else if([1,2,6].includes(e.kind))obj=(e.kind===2?'ellipse':'rect')+'(width:'+mm(w)+',height:'+mm(h)+',fill:'+bg+',stroke:'+st+(e.kind===6?',radius:'+mm(Math.min(w/2,h/2,2.5)):'')+')';
 else if(e.kind===7){let [x0,x1]=e.align&1?[w,0]:[0,w],[y0,y1]=e.align&2?[h,0]:[0,h];obj='polygon(('+mm(x0)+','+mm(y0)+'),('+mm(x1)+','+mm(y0)+'),('+mm(x0)+','+mm(y1)+'),fill:'+bg+',stroke:'+st+')'}
 else{let vx=w,vy=h;if(e.align&1){vx=-w;x+=w}if(e.align&2){vy=-h;y+=h}if(e.kind===3&&e.align&4&&e.fg>=0)st='(paint:'+fg+',thickness:'+pt(e.stroke)+',dash:(0.76mm,0.73mm))';if(e.kind===4){let a=Math.atan2(vy,vx);for(let t of [-.44,.44])emit(x+vx,y+vy,'line(end:('+mm(-1.35*Math.cos(a+t))+','+mm(-1.35*Math.sin(a+t))+'),stroke:'+st+')')}obj='line(end:('+mm(vx)+','+mm(vy)+'),stroke:'+st+')'}
 emit(x,y,obj);for(const h of decals)emit(h.x,h.y+h.h,'line(end:('+mm(h.w)+','+mm(-h.h)+'),stroke:'+stroke(h)+')')
 }}
 return {source:lines.join('\n')+'\n',assets};
}

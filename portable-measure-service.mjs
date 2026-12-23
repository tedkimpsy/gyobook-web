import {measureInfo} from './public/measure-wizard.mjs';
import {buildMeasure,encodeMeasure,validateMeasure} from './portable-measure.mjs';
import {measureLegacyAnnotation} from './annotation-legacy-measure.mjs';
const ensure=(v,s)=>{if(!v)throw Error(s)};
export function measurePalette(api,bytes,group){
 const d=api.openGyo(bytes);ensure(Number.isInteger(group)&&group>0&&d.pages===1&&!d.images.length&&d.items.length>=2&&d.items.every(e=>e.group===group&&e.page===0),'독립 측정 도해 데이터만 읽습니다.');
 let old=measureInfo(d,0);ensure(old,'측정 도해 원본 설정이 없습니다.');const a=buildMeasure(old.spec,old.width);ensure(a.v.length===d.items.length,'색상 역할을 안전하게 확인할 수 없습니다.');const observed=new Map(),result={},ambiguous=[];
 for(let [i,e] of a.v.entries())for(let k of ['fg','bg'])if(e[k]>=0&&d.items[i][k]>=0){if(!observed.has(e[k]))observed.set(e[k],new Set());observed.get(e[k]).add(d.items[i][k])}
 for(let [k,v] of observed)if(v.size===1)result[k]=[...v][0];else ambiguous.push(k);return {colors:result,ambiguous}
}
export function portableMeasureEdit(api,bytes,group,j){
 ensure(Number.isInteger(group)&&group>0&&j&&typeof j.title==='string'&&j.title.length<=72&&typeof j.meta==='string'&&j.meta.length<=512&&typeof j.subject==='string'&&j.subject.length<=64&&Number.isFinite(j.width)&&j.width>=38&&j.width<=297.001&&![j.title,j.meta,j.subject].some(s=>/[\x00-\x1f]/.test(s)),'측정 도해 설정 오류');
 const d=api.openGyo(bytes);ensure(d.pages===1&&!d.images.length&&d.items.length>=2&&d.items.every(e=>e.group===group&&e.page===0),'독립 도해 데이터만 편집할 수 있습니다.');
 let old=measureInfo(d,0);ensure(old,'구판 정적 V22 또는 지원하지 않는 도해 원본은 변경하지 않습니다.');
 const shadow={...d,items:d.items.map(e=>({...e}))};shadow.items[0].text=j.title;shadow.items[1].data=j.meta;shadow.items[1].text=j.subject;let next=measureInfo(shadow,0);ensure(next&&old.id===next.id,'도해 설정 원본 형식 오류');validateMeasure(next.spec,j.width);ensure(encodeMeasure(next.spec)===j.meta,'도해 설정 원본 형식 오류');
 const a=buildMeasure(old.spec,old.width),b=buildMeasure(next.spec,j.width);ensure(a.v.length===d.items.length&&b.v.length>0&&b.v.length<=1000,'원본 요소를 그대로 유지할 수 없는 도해 설정');
 const ox=d.items[0].x-a.v[0].x,oy=d.items[0].y-a.v[0].y,observed=new Map(),palette=new Map();
 for(let [i,e] of a.v.entries())for(let k of ['fg','bg'])if(e[k]>=0&&d.items[i][k]>=0){if(!observed.has(e[k]))observed.set(e[k],new Set());observed.get(e[k]).add(d.items[i][k])}
 for(let [k,v] of observed)if(v.size===1)palette.set(k,[...v][0]);const cols=Object.entries(j.colors??{});ensure(cols.length<=12&&cols.every(([k,v])=>/^\d+$/.test(k)&&+k<=0xffffff&&Number.isInteger(v)&&v>=0&&v<=0xffffff),'색상 형식 오류');for(let [k,v] of cols)palette.set(+k,v);
 let dim=api.dimensions(d,0);for(let e of b.v){e.x+=ox;e.y+=oy;e.group=group;for(let k of ['fg','bg'])e[k]=palette.get(e[k])??e[k];ensure(e.x>=-.001&&e.y>=-.001&&e.x+e.w<=dim.w+.001&&e.y+e.h<=dim.h+.001,'도해가 쪽 범위를 벗어납니다.')}
 const record=d.meta.rows.find(r=>r.k==='GYO_BLOCK'&&r.id===0);ensure(record,'도해 블록 정보가 없습니다.');
 let globals=d.meta.rows.filter(r=>r.id===undefined&&['GYO_LAYOUT','GYO_LAYOUT_H','GYO_FOLIO','GYO_STYLE','GYO_SKIN','GYO_DESIGN'].includes(r.k)).map(r=>r.line);
 d.items=b.v;d.tail='\n'+globals.join('\n')+'\n'+d.items.map((e,i)=>(b.faces.has(i)?'GYO_FONT '+i+' "Pretendard"\n':'')+record.line.replace(/^(\S+)\s+\d+/,'$1 '+i)).join('\n')+'\n';d.originalCount=-1;d.originalBytes=undefined;d.trailer=new Uint8Array();return api.serializeGyo(d)
}
const col=c=>c<0?'none':'rgb("'+c.toString(16).padStart(6,'0').toUpperCase()+'")';
const quote=s=>'"'+String(s).replaceAll('\\','\\\\').replaceAll('"','\\"').replaceAll('\n','\\n').replace(/[\x00-\x08\x0b-\x1f]/g,'')+'"';
function typPath(e){let tokens=e.text.trim().split(/\s+/),s='curve(fill:'+col(e.bg)+',stroke:'+(e.fg<0?'none':'(paint:'+col(e.fg)+',thickness:'+e.stroke+'pt,cap:"round",join:"round")')+',fill-rule:"non-zero"',open=false,pending=false,drawn=false,cnt=0;
 while(tokens.length){let c=tokens.shift(),n=c==='M'||c==='L'?2:c==='C'?6:c==='Z'?0:-1;if(n<0||++cnt>256||c==='M'&&pending||c!=='M'&&!open||c==='Z'&&pending)throw Error('원본 경로 형식 오류');let a=tokens.splice(0,n).map(x=>{if(!/^\d{1,4}$/.test(x)||+x>1000)throw Error('원본 경로 좌표 오류');return +x});if(a.length!==n)throw Error('원본 경로 누락');let pt=i=>'('+(e.w*a[i*2]/1000).toFixed(6)+'mm,'+(e.h*a[i*2+1]/1000).toFixed(6)+'mm)';
 if(c==='M'){open=true;pending=true;s+=',curve.move('+pt(0)+')'}else if(c==='L'){drawn=true;pending=false;s+=',curve.line('+pt(0)+')'}else if(c==='C'){drawn=true;pending=false;s+=',curve.cubic('+pt(0)+','+pt(1)+','+pt(2)+')'}else{open=false;s+=',curve.close(mode:"straight")'}
 }if(!drawn||pending)throw Error('원본 경로 종료 오류');return s+')'
}
export function measureTypst(api,d,{includeFolio=true}={}){
 ensure(d.pages===1&&!d.images.length,'독립 측정 도해 형식 오류');let dim=api.dimensions(d,0),wide=dim.w>dim.h,out=['#set page(paper:"a4",margin:0mm'+(wide?',flipped:true':'')+')','#set text(font:("Pretendard","Segoe UI Emoji"),lang:"ko",top-edge:"cap-height",bottom-edge:"baseline")','#box(width:0pt,height:0pt)'];
 function render(e,manualRows=null){let x=e.x,y=e.y,w=e.w,h=e.h,fg=col(e.fg),bg=col(e.bg),stroke=e.fg<0?'none':e.stroke+'pt+'+fg;
 if(e.kind===0){let lines=manualRows??measureLegacyAnnotation([{id:'t',text:e.text,widthMM:w,pt:e.pt,weight:e.bold?700:400}])[0].rows.map(r=>r.text);for(let [i,line] of lines.entries()){if(!line)continue;let top=y+(i*e.step*e.pt+.12*e.pt)*25.4/72,weight=e.bold?'"bold"':'"regular"',align=['left','center','right'][e.align]??'left';out.push('#place(top+left,dx:'+x+'mm,dy:'+top+'mm,block(width:'+w+'mm,align('+align+',context {let t=box(text(size:'+e.pt+'pt,weight:'+weight+',fill:'+fg+','+quote(line)+'));let m=measure(t).width; if m>'+w+'mm {scale(x:'+w+'mm/m*100%,reflow:true,t)} else {t}})))')}return}
 let obj;if(e.kind===8)obj=typPath(e);else if(e.kind===1||e.kind===2)obj=(e.kind===1?'rect':'ellipse')+'(width:'+w+'mm,height:'+h+'mm,fill:'+bg+',stroke:'+stroke+')';else if(e.kind===3){if(e.align&1){x+=w;w=-w}if(e.align&2){y+=h;h=-h}obj='line(end:('+w+'mm,'+h+'mm),stroke:'+stroke+')'}else throw Error('지원하지 않는 도해 요소');
 out.push('#place(top+left,dx:'+x+'mm,dy:'+y+'mm,'+obj+')')
 }
 d.items.forEach(e=>render(e));
 if(includeFolio&&/^\s*GYO_FOLIO\s+1\s*$/m.test(d.tail))render({kind:0,x:dim.w-46,y:dim.h-15,w:27,h:5,pt:9,step:1.55,bold:1,align:2,fg:0x161616,bg:-1,stroke:.55,text:'01'},['01']);
 return out.join('\n')+'\n'
}

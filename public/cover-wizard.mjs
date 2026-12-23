import {portableCover} from './portable-cover-browser.mjs';
import {measureTextBatch} from './measure-text.mjs';
import {openGyo,serializeGyo,layout} from './gyo.mjs';
import {readDocumentMeta,serializeDocumentMeta} from './document-meta.mjs';
export const designs=['아치','리본','모듈','궤도','겹친 종이','가는 격자','수평선','접힌 면','문턱','경사선','반투명 종이'];
const palettes=['기본','종이빛','숲빛','밤빛','포도빛'];
export const fields=['series','title','subtitle','lead','author','institution','date'];
const labels=['시리즈','제목','부제목','소개 문구','글쓴이','발행 기관','발행일'];
export function coverFields(d){return fields.map(k=>d.items.find(e=>e.data==='cover:'+k)?.text??'')}
export function insertCover(dest,src,pg){
 let d=openGyo(serializeGyo(dest)),m=readDocumentMeta(d),n=readDocumentMeta(src);
 if(d.pages>=2000||!Number.isInteger(pg)||pg<0||pg>=d.pages)throw Error('쪽 범위를 확인하세요.');
 if(m.other.some(s=>/^\s*GYO_(EXAM|QANSWER|QORD|TEACHER_PAGE|BOOKREF|EXAM_START|ANSWERS)\b/.test(s)))throw Error('시험지와 자동 참조 문서에는 원본 표지 삽입을 지원하지 않습니다.');
 if(src.pages!==1||fields.some(k=>src.items.filter(e=>e.data==='cover:'+k&&e.kind===0).length!==1))throw Error('표지 원본 형식이 아닙니다.');
 if(n.other.some(s=>s.trim()&&!/^\s*GYO_(FONT|TYPO)\s+\d+\s/.test(s)))throw Error('표지 서식의 추가 정보가 유효하지 않습니다.');
 const p=structuredClone(m.sheets[pg]??m.layout),occupied=d.items.some(e=>e.page===pg)||p.regions.length>0;
 if(!!p.landscape!==!!(n.sheets[0]??n.layout).landscape)throw Error('표지와 현재 쪽 방향이 다릅니다.');
 if(occupied){
   d.pages++;for(let e of d.items)if(e.page>=pg)e.page++;
   m.sheets=Object.fromEntries(Object.entries(m.sheets).map(([k,v])=>[+k>=pg?+k+1:k,v]));
   for(let key of ['masters','footers'])m[key]=Object.fromEntries(Object.entries(m[key]).map(([k,v])=>{let a=k.split(':');return [a[0]==='1'&&+a[1]>=pg?'1:'+(+a[1]+1):k,v]}));
 }
 p.regions=[];p.columns=1;m.sheets[pg]=p;
 const count=d.items.length,im=d.images.length;d.images.push(...src.images);
 for(let e of src.items){let q={...e,page:pg,raw:undefined,original:undefined};if(q.kind===5)q.data=String(+q.data+im);d.items.push(q)}
 m.other.push(...n.other.map(s=>s.replace(/^(\s*GYO_(?:FONT|TYPO)\s+)(\d+)/,(_,a,b)=>a+(+b+count))));
 m.pages=d.pages;d.tail=serializeDocumentMeta(d,m);d.originalPages=-1;d.originalCount=-1;d.originalImageCount=-1;d.originalBytes=undefined;d.trailer=new Uint8Array();
 return openGyo(serializeGyo(d))
}
const put=(tag,cls,txt)=>Object.assign(document.createElement(tag),{className:cls||'',textContent:txt??''});
export function mountCover({wide=false,initial=null,onReady,onBusy,portable=false}={}){
 const body=put('div','cover-wizard'),controls=put('div','cover-controls'),preview=put('div','cover-preview'),header=put('div','cover-preview-title',portable?'출력 미리보기':'원본 조판 미리보기'),status=put('div','cover-status',''),image=put('img');image.alt='원본 표지 미리보기';
 preview.append(header,image,status);body.append(controls,preview);
 const sel=put('select');sel.setAttribute('aria-label','표지 디자인');for(let [i,n] of designs.entries())sel.add(new Option(n,String(i+81)));controls.append(put('label','cover-label','표지 디자인'),sel);
 const palette=put('div','cover-palettes');controls.append(put('label','cover-label','색상'),palette);
 let chosen=initial?.palette??0,revision=0,timer=null,url=null,current=null,disposed=false,changed=false;
 sel.value=String(initial?.design??81);
 const inputs=fields.map((k,i)=>{let l=put('label','cover-field',labels[i]),x=put(i===1||i===3?'textarea':'input');x.maxLength=500;x.rows=i===3?3:2;x.setAttribute('aria-label',labels[i]);l.append(x);controls.append(l);x.oninput=()=>{changed=true;schedule()};return x});
 function setFieldsLocked(value){for(const x of inputs){x.readOnly=value;x.setAttribute('aria-busy',String(value))}}
 function thumbs(){palette.replaceChildren();for(let [j,n] of palettes.entries()){let b=put('button','cover-palette');b.type='button';b.title=n;b.setAttribute('aria-label',n);b.setAttribute('aria-pressed',String(chosen===j));let im=put('img');im.alt='';im.src='/api/native-cover-thumb?design='+sel.value+'&palette='+j;b.append(im,put('span','',n));b.onclick=()=>{chosen=j;thumbs();schedule()};palette.append(b)}}
 sel.onchange=()=>{thumbs();schedule()};thumbs();
 async function render(){const rev=++revision;current=null;onBusy?.(true);status.textContent='조판 미리보기 생성 중';try{
 let payload={design:+sel.value,palette:chosen,wide,fields:changed?inputs.map(x=>x.value):undefined};
 let bytes;if(portable){let prefix='/api/portable-cover-snapshot?design='+payload.design+'&palette='+payload.palette+'&wide='+Number(payload.wide),a=await fetch(prefix);if(!a.ok)throw Error(await a.text());let raw=new Uint8Array(await a.arrayBuffer());if(!payload.fields)bytes=raw;else{let n=await fetch(prefix+'&nominal=1');if(!n.ok)throw Error(await n.text());let nominal=new Uint8Array(await n.arrayBuffer());let fields=payload.fields.map(t=>t.replaceAll('\r\n','\n').replaceAll('\n','\r\n'));bytes=await portableCover(raw,nominal,fields,f=>measureTextBatch(f,{fontBase:new URL('/fonts/',location.href)}),{design:payload.design,wide:payload.wide})}}else{let r=await fetch('/api/native-cover',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});if(!r.ok)throw Error(await r.text());bytes=await r.arrayBuffer()}if(disposed||rev!==revision)return;
 const d=openGyo(bytes);if(!changed)coverFields(d).forEach((s,i)=>inputs[i].value=s.replaceAll('\r\n','\n'));setFieldsLocked(false);
 let p=await fetch(portable?'/api/template-preview':'/api/native-cover-preview',{method:'POST',body:bytes});if(!p.ok)throw Error(await p.text());
 const blob=await p.blob();if(disposed||rev!==revision)return;
 if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(blob);image.src=url;current=d;status.textContent='';onBusy?.(false);onReady?.(d);
 }catch(e){if(!disposed&&rev===revision){status.textContent=e.message;current=null;setFieldsLocked(false);onBusy?.(true)}}}
 function schedule(){revision++;current=null;if(!changed)setFieldsLocked(true);onBusy?.(true);clearTimeout(timer);timer=setTimeout(render,260)}
 if(initial?.fields){initial.fields.forEach((s,i)=>inputs[i].value=s);changed=true}
 schedule();return {body,get:()=>{if(!current)throw Error('표지 미리보기 완료 후 삽입하세요.');return current},dispose(){disposed=true;revision++;clearTimeout(timer);if(url)URL.revokeObjectURL(url)}}
}

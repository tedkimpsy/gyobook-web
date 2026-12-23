import {openGyo,serializeGyo,layout,dimensions,newGroup} from './gyo.mjs';
export function annotationInfo(doc,index){
 const e=doc.items[index];if(!e||e.type!==20||!e.group)return null;const all=doc.items.map((a,i)=>({a,i})).filter(q=>q.a.page===e.page&&q.a.group===e.group);if(all.length!==24||all.some(q=>q.a.type!==20))return null;
 all.sort((a,b)=>a.a.idx-b.a.idx);if(all.some((q,i)=>q.a.idx!==i))return null;const v=all.map(q=>q.a),visible=v.filter(e=>e.w>0||e.h>0),x=Math.min(...visible.map(e=>e.x)),y=Math.min(...visible.map(e=>e.y)),right=Math.max(...visible.map(e=>e.x+e.w));let defaults=[[.75,.18],[.65,.5],[.82,.82]];
 const rows=defaults.map(([x,y],i)=>{let k=9+i*5,a=v[k].data?.trim().split(/\s+/).map(Number);if(a?.length===2&&a.every(n=>Number.isFinite(n)&&n>=0&&n<=1))[x,y]=a;else if(v[k].kind===2&&v[k].w>0&&v[k].h>0&&v[0].w>0&&v[0].h>0){let ax=(v[k].x+v[k].w/2-v[0].x)/v[0].w,ay=(v[k].y+v[k].h/2-v[0].y)/v[0].h;if(ax>=0&&ax<=1&&ay>=0&&ay<=1)[x,y]=[ax,ay]}return {x,y,title:v[k+3].text,body:v[k+4].text}});
 return {indices:all.map(q=>q.i),page:e.page,group:e.group,x,y,w:right-x,h:dimensions(doc,e.page).h-y,rows,image:v[0].kind===5?doc.images[+v[0].data-1]?.bytes:null};
}
const base64=b=>{let s='';for(let i=0;i<b.length;i+=0x8000)s+=String.fromCharCode(...b.subarray(i,i+0x8000));return btoa(s)};
async function generate(image,rows,w,h){
 if(!image)throw Error('PNG 또는 JPEG 그림을 선택하세요.');
 if(!rows.some(r=>r.title.trim()||r.body.trim()))throw Error('주석을 한 개 이상 입력하세요.');
 const r=await fetch('/api/native-annotation',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({image:base64(image),rows,w,h})});if(!r.ok)throw Error(await r.text());return openGyo(await r.arrayBuffer());
}
function intersects(a,x,y,w,h){return (a.w>0||a.h>0)&&a.x<x+w&&a.x+a.w>x&&a.y<y+h&&a.y+a.h>y}
export function mergeAnnotation(doc,info,src,{page,x,y}){
 if(src.pages!==1||src.items.length!==24||src.items.some((e,i)=>e.type!==20||e.idx!==i)||src.images.length!==1)throw Error('원본 주석 형식 오류');
 let d=openGyo(serializeGyo(doc)),group=info?.group??newGroup(d),pg=info?.page??page,ox=info?.x??x,oy=info?.y??y;
 const set=new Set(info?.indices??[]),w=Math.max(...src.items.map(e=>e.x+e.w)),h=Math.max(...src.items.map(e=>e.y+e.h));
 const dim=dimensions(d,pg);if(ox+w>dim.w+.01||oy+h>dim.h+.01||d.items.some((e,i)=>!set.has(i)&&e.page===pg&&intersects(e,ox,oy,w,h)))throw Error('주석과 다른 개체가 겹치거나 쪽 밖으로 넘어갑니다. 공간을 확보한 후 적용하세요.');
 let im=d.images.findIndex(a=>a.bytes.length===src.images[0].bytes.length&&a.bytes.every((v,i)=>v===src.images[0].bytes[i]));if(im<0){im=d.images.length;d.images.push(src.images[0])}
 const indices=info?.indices??Array.from({length:24},(_,i)=>d.items.length+i);
 // Stable item indices; only metadata owned by changed 24 primitives is refreshed.
 const allowed=new Set(['GYO_BLOCK','GYO_TEXT','GYO_TEXT2','GYO_FONT','GYO_TYPO','GYO_KWORD','GYO_SIZED','GYO_GAP','GYO_ROLE','GYO_FILL_COLUMN','GYO_CELL']);
 for(let r of d.meta.rows)if(set.has(r.id)){if(!allowed.has(r.k))throw Error('지원하지 않는 주석 메타데이터입니다.');d.tail=d.tail.replace(r.line,'')}
 for(let [i,e] of src.items.entries()){const p={...e,page:pg,group,x:e.x+ox,y:e.y+oy,raw:undefined,original:undefined};if(p.kind===5)p.data=String(im+1);d.items[indices[i]]=p}
 for(let r of src.meta.rows)if(r.id!==undefined){if(!allowed.has(r.k))throw Error('지원하지 않는 주석 메타데이터입니다.');d.tail+='\n'+r.line.replace(/^(\S+)\s+\d+/,'$1 '+indices[r.id])+'\n'}
 d.originalBytes=undefined;d.originalCount=-1;d.originalImageCount=-1;d.trailer=new Uint8Array();
 return {doc:openGyo(serializeGyo(d)),selection:indices[0]}
}
// Explicit placement plan: a preview never mutates the current document or silently adds a page.
export function planAnnotation(doc,src,page,where){
 try{
  if(!['current','new'].includes(where)||page<0||page>=doc.pages)throw Error('삽입할 쪽을 확인하세요.');
  let d=doc,pg=page,l=layout(doc,page),dim=dimensions(doc,page),w=Math.max(...src.items.map(e=>e.x+e.w)),h=Math.max(...src.items.map(e=>e.y+e.h));
  if(where==='new'){
   d=openGyo(serializeGyo(doc));pg=d.pages++;
   if(d.meta.sheet.has(page)){d.tail+='\nGYO_SHEET'+(l.landscape?'_H':'')+' '+pg+' '+[l.left,l.right,l.top,l.bottom,l.gap,l.gutter,l.columns].join(' ')+'\n';
    for(let ln of d.meta.keyMap.get('GYO_GRID')||[]){let m=/^(\s*GYO_GRID\s+)(\d+)(?=\s)/.exec(ln);if(m&&+m[2]===page)d.tail+=ln.replace(/^(\s*GYO_GRID\s+)\d+/,(_,h)=>h+pg)}
   }
   d.originalBytes=undefined;d.originalCount=-1;d.originalImageCount=-1;d.trailer=new Uint8Array();d=openGyo(serializeGyo(d));
  }
  let y=where==='new'?l.top:Math.max(l.top,...d.items.filter(e=>e.page===pg&&(e.w>0||e.h>0)).map(e=>e.y+e.h+l.gap));
  if(w>dim.w-l.left-l.right+.01||y+h>dim.h-l.bottom+.01)throw Error(where==='current'?'현재 쪽에 그림 주석을 넣을 공간이 부족합니다. 새 쪽에 넣기를 선택하세요.':'새 쪽의 조판 여백과 그림 주석 크기를 확인하세요.');
  let result=mergeAnnotation(d,null,src,{page:pg,x:l.left,y});
  return {...result,ok:true,page:pg,notice:(where==='new'?'문서 끝에 새 '+(pg+1)+'쪽을 추가합니다.':'현재 '+(pg+1)+'쪽에 삽입합니다.')+(doc.family==='GYO1'?' 그림을 포함하므로 이미지 지원 형식(GYO2)으로 저장됩니다. 기존 내용은 보존됩니다.':'')};
 }catch(e){return {ok:false,notice:e.message}}
}
const el=(tag,cls,txt)=>Object.assign(document.createElement(tag),{className:cls||'',textContent:txt??''});
export function mountAnnotation({info,width,height,onBusy}){
 let rows=info?.rows?.map(r=>({...r}))??[[.75,.18],[.65,.5],[.82,.82]].map(([x,y])=>({x,y,title:'',body:''})),image=info?.image??null,active=0,revision=0,timer=null,disposed=false,url=null,previewUrl=null,current=null,readSequence=0,reading=false;
 const body=el('div','annotation-wizard'),left=el('div','annotation-left'),right=el('div','annotation-right'),file=el('input'),choose=el('button','',image?'그림 교체':'그림 선택'),stage=el('div','annotation-stage'),surface=el('div','annotation-image'),pic=el('img'),marker=el('div'),message=el('div','annotation-message'),preview=el('img','annotation-proof');
 pic.alt='원본 그림';preview.alt='원본 주석 조판 미리보기';file.type='file';file.accept='image/png,image/jpeg';file.hidden=true;choose.type='button';choose.onclick=()=>file.click();stage.append(surface);surface.append(pic,marker);left.append(choose,file,stage,el('div','annotation-caption','원본 그림에서 번호 위치를 조정합니다.'),preview,message);body.append(left,right);
 let cards=[];
 function pins(){marker.replaceChildren();rows.forEach((r,i)=>{if(!image)return;let m=el('button','annotation-pin',String(i+1));m.type='button';m.title='주석 '+(i+1);m.setAttribute('aria-label','주석 '+(i+1)+' 위치');m.style.left=(r.x*100)+'%';m.style.top=(r.y*100)+'%';m.dataset.active=String(i===active);m.onclick=e=>{e.stopPropagation();activate(i)};marker.append(m)});cards.forEach((c,i)=>c.dataset.active=String(i===active))}
 function activate(i){active=i;pins()}
 surface.addEventListener('pointerdown',e=>{if(!image||e.target.closest('button'))return;let r=pic.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)return;rows[active].x=(e.clientX-r.left)/r.width;rows[active].y=(e.clientY-r.top)/r.height;pins();schedule()});
 for(let i=0;i<3;i++){let card=el('section','annotation-card'),head=el('button','annotation-index','0'+(i+1)),title=el('input'),desc=el('textarea'),a=el('label','','제목'),b=el('label','','설명');head.type='button';head.onclick=()=>activate(i);title.value=rows[i].title;desc.value=rows[i].body;title.maxLength=600;desc.maxLength=600;title.setAttribute('aria-label','주석 '+(i+1)+' 제목');desc.setAttribute('aria-label','주석 '+(i+1)+' 설명');title.onfocus=desc.onfocus=()=>activate(i);title.oninput=()=>{rows[i].title=title.value;schedule()};desc.oninput=()=>{rows[i].body=desc.value;schedule()};a.append(title);b.append(desc);card.append(head,a,b);right.append(card);cards.push(card)}
 function load(){if(url)URL.revokeObjectURL(url);if(!image){pic.removeAttribute('src');stage.dataset.empty='true';return}delete stage.dataset.empty;url=URL.createObjectURL(new Blob([image]));pic.src=url;choose.textContent='그림 교체';pins()}
 async function readFile(f){if(!f)return;if(!f.size||f.size>16000000||!['image/png','image/jpeg'].includes(f.type)){message.textContent='PNG 또는 JPEG · 최대 16 MB. 기존 그림은 유지됩니다.';return}
  const seq=++readSequence;reading=true;revision++;current=null;clearTimeout(timer);onBusy?.(true);message.textContent='그림을 불러오는 중';
  try{let bytes=new Uint8Array(await f.arrayBuffer());if(disposed||seq!==readSequence)return;image=bytes;reading=false;load();schedule()}catch(err){if(!disposed&&seq===readSequence){reading=false;message.textContent='그림을 읽지 못했습니다. 다시 선택하세요.'}}
 }
 file.onchange=()=>{let f=file.files[0];file.value='';readFile(f)};stage.ondragover=e=>e.preventDefault();stage.ondrop=e=>{e.preventDefault();readFile(e.dataTransfer.files[0])};stage.onclick=e=>{if(!image)file.click()}
 function schedule(){let rev=++revision;current=null;clearTimeout(timer);onBusy?.(true);if(reading){message.textContent='그림을 불러오는 중';return}if(!image){message.textContent='그림을 선택하세요.';return}if(!rows.some(r=>r.title.trim()||r.body.trim())){message.textContent='주석 내용을 입력하세요.';return}message.textContent='미리보기 생성 중';timer=setTimeout(async()=>{try{let d=await generate(image,rows,width,height);if(disposed||rev!==revision)return;let r=await fetch('/api/native-annotation-preview',{method:'POST',body:serializeGyo(d)});if(!r.ok)throw Error(await r.text());let blob=await r.blob();if(disposed||rev!==revision)return;if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=URL.createObjectURL(blob);preview.src=previewUrl;current=d;message.textContent='';onBusy?.(false)}catch(e){if(!disposed&&rev===revision)message.textContent=e.message}},300)}
 load();schedule();return {body,get(){if(!current)throw Error('미리보기 완료 후 적용하세요.');return current},dispose(){disposed=true;revision++;clearTimeout(timer);if(url)URL.revokeObjectURL(url);if(previewUrl)URL.revokeObjectURL(previewUrl)}}
}

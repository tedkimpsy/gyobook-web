import {itemBlock,openGyo,serializeGyo} from './gyo.mjs';
import {rasterSize} from './image-print-fit.mjs';
export const sceneNames=["아동 남아 · 여성 상담자","아동 여아 · 남성 상담자","청소년 남학생 · 남성 상담자","청소년 여학생 · 여성 상담자","성인 남성 · 여성 상담자","성인 여성 · 남성 상담자","노년 남성 · 남성 상담자","노년 여성 · 여성 상담자","휠체어를 사용하는 아동 · 여성 상담자","논바이너리 성인 · 남성 상담자","성인 상담 · 기본 삽화"];
export function sceneInfo(doc,index){
 let e=doc.items[index],k=Math.abs(itemBlock(doc,index));
 if(!e?.group||k<691||k>693||doc.meta?.keyMap?.has('GYO_EXAM'))return null;
 let indices=doc.items.map((q,i)=>q.page===e.page&&q.group===e.group?i:-1).filter(i=>i>=0);
 if(indices.some(i=>Math.abs(itemBlock(doc,i))!==k))return null;
 let imgs=indices.filter(i=>doc.items[i].kind===5&&doc.images[+doc.items[i].data-1]);
 if(imgs.length!==1)return null;
 let i=imgs[0],art=doc.items[i];if(!(art.w>0&&art.h>0))return null;
 return{page:e.page,group:e.group,indices,index:i,kind:k,flow:itemBlock(doc,index)>0};
}
const equal=(a,b)=>a?.length===b?.length&&a.every((v,i)=>v===b[i]);
export function replaceScene(source,info,image,px){
 const now=sceneInfo(source,info.index);if(!now||now.group!==info.group||now.page!==info.page||now.kind!==info.kind)throw Error("선택한 상담 도해를 다시 확인하세요.");
 if(image.mime!=='image/jpeg'||image.bytes[0]!==255||image.bytes[1]!==216||image.bytes.length>16_000_000||!Number.isFinite(px.w)||!Number.isFinite(px.h)||px.w<=0||px.h<=0)throw Error("원본 상담 삽화 정보를 읽을 수 없습니다.");
 const old=source.items[now.index],current=source.images[+old.data-1];if(equal(current.bytes,image.bytes))return{doc:source,changed:false,selection:now.index};
 let d=openGyo(serializeGyo(source)),e=d.items[now.index],at=d.images.findIndex(x=>x.mime===image.mime&&equal(x.bytes,image.bytes));
 if(at<0){d.images.push(image);at=d.images.length-1}
 // Preserve occupied rectangle and center: native free placement rule.
 // In a flow block, keep the existing reserved footprint; no unrelated reflow.
 let w=Math.min(e.w,e.h*px.w/px.h),h=w*px.h/px.w;e.x+=(e.w-w)/2;e.y+=(e.h-h)/2;e.w=w;e.h=h;e.data=String(at+1);e.raw=undefined;e.original=undefined;
 return{doc:openGyo(serializeGyo(d)),changed:true,selection:now.index};
}
export function mountSceneWizard(host,{doc,info,preview,onValidity=()=>{},commit,resolve=async i=>{let r=await fetch('/api/counsel-scene?id='+i);if(!r.ok)throw Error("상담 삽화를 불러올 수 없습니다.");return{bytes:new Uint8Array(await r.arrayBuffer()),mime:'image/jpeg'}}}){
 const el=(tag,txt)=>{let e=document.createElement(tag);if(txt)e.textContent=txt;return e};
 host.style.cssText='display:flex;flex-wrap:wrap;gap:20px;align-items:flex-start';
 let list=el('div'),panel=el('section'),detail=el('p'),status=el('p'),previewBox=el('div');status.setAttribute('role','status');list.style.cssText='display:flex;flex:0 1 300px;min-width:220px;max-width:100%;flex-direction:column;gap:6px;max-height:49vh;overflow-y:auto;scrollbar-gutter:stable;padding:4px';panel.style.cssText='flex:1 1 400px;min-width:0;max-width:100%';previewBox.style.cssText='max-width:100%;overflow:auto;padding:4px 0';
 detail.textContent="대화와 말풍선, 배치는 그대로 유지합니다.";detail.className='hint';panel.append(detail,previewBox,status);host.append(list,panel);let chosen=null,seq=0;
 const render=(d)=>{previewBox.replaceChildren(preview({...d,items:info.indices.map(i=>d.items[i])},{width:Math.max(200,Math.min(760,panel.clientWidth||520)),height:420}))};
 render(doc);requestAnimationFrame(()=>{if(host.isConnected&&!chosen)render(doc)});onValidity(false);let buttons=[];
 for(let i=1;i<=11;i++){let b=el('button',sceneNames[i-1]);b.type='button';b.dataset.sceneChoice=String(i);b.style.cssText='text-align:left;padding:10px 12px;white-space:normal';b.setAttribute('aria-pressed','false');buttons.push(b);list.append(b);b.onclick=async()=>{let n=++seq;chosen=null;onValidity(false);for(let x of buttons)x.setAttribute('aria-pressed',String(x===b));status.textContent="삽화를 확인하는 중입니다.";try{let image=await resolve(i),px=await rasterSize(image);if(n!==seq||!host.isConnected)return;let q=replaceScene(doc,info,image,px);render(q.doc);chosen=q;status.textContent=q.changed?"":"현재 삽화와 같습니다.";onValidity(true)}catch(e){if(n===seq)status.textContent=e.message}}}
 return()=>{if(!chosen)throw Error("상담 장면을 선택하세요.");if(chosen.changed)commit(chosen);return true};
}

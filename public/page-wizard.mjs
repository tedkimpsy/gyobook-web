import {hasReferences} from './reference-projection.mjs';
import {duplicateReferencePages,reorderReferencePages,deleteReferencePages} from './reference-core.mjs';
import {duplicatePages,reorderPages,deletePages,exportPagePack,importPagePack} from './page-ops.mjs';
export function mountPageWizard(host,{doc,page=0,onChange=()=>{},onPack=()=>{},onCancel=()=>{}}={}){
 let D=host.ownerDocument;host.replaceChildren();let root=D.createElement("section");host.append(root);root.style.cssText="font:400 14px Pretendard,'Pretendard Variable',sans-serif;color:#253431;display:grid;gap:15px;padding:20px;width:min(650px,100%);box-sizing:border-box";
 const mk=(tag,s,p)=>{let e=D.createElement(tag);if(s)e.textContent=s;if(p)p.append(e);return e};let title=mk("h2","쪽 관리",root);title.style.margin=0;
 const btn=(s,p)=>{let b=mk("button",s,p);b.type="button";b.style.cssText="background:white;border:1px solid #cbd8d2;border-radius:7px;padding:9px 14px;color:inherit;font:inherit;cursor:pointer";return b};
 let toolbar=mk("div","",root);toolbar.style.cssText="display:flex;gap:8px;flex-wrap:wrap";let list=mk("div","",root);list.style.cssText="display:grid;gap:5px;max-height:340px;overflow:auto;border:1px solid #d8e1dc;border-radius:8px;padding:10px";let actions=mk("div","",root);actions.style.cssText="display:flex;gap:8px;flex-wrap:wrap";
 let err=mk("p","",root);err.role="status";err.style.cssText="color:#982b2b;min-height:20px;margin:0";let bottom=mk("div","",root);bottom.style.cssText="display:flex;gap:8px;justify-content:flex-end";
 let order=Array.from({length:doc.pages},(_,i)=>i),selected=new Set([page]),count=mk("input","",actions);count.type="number";count.min=1;count.max=20;count.value=1;count.setAttribute("aria-label","복제 횟수");count.style.cssText="width:64px;border:1px solid #cbd8d2;border-radius:7px;padding:9px";
 function draw(){list.replaceChildren();for(let p of order){let label=mk("label","",list);label.style.cssText="display:flex;align-items:center;gap:10px;padding:9px;border-radius:5px;background:#f4f8f5";let c=mk("input","",label);c.type="checkbox";c.checked=selected.has(p);c.onchange=()=>{if(c.checked)selected.add(p);else selected.delete(p)};mk("span",(p+1)+"쪽 · "+doc.items.filter(x=>x.page===p).length+"개 요소",label)}}
 const run=f=>{try{err.textContent="";f()}catch(e){err.textContent=e.message}};const chosen=()=>order.filter(p=>selected.has(p));const unmodified=()=>{if(order.some((p,i)=>p!==i))throw Error("순서 변경을 먼저 적용하세요.")};
 btn("위로",toolbar).onclick=()=>{for(let i=1;i<order.length;i++)if(selected.has(order[i])&&!selected.has(order[i-1]))[order[i-1],order[i]]=[order[i],order[i-1]];draw()};
 btn("아래로",toolbar).onclick=()=>{for(let i=order.length-2;i>=0;i--)if(selected.has(order[i])&&!selected.has(order[i+1]))[order[i],order[i+1]]=[order[i+1],order[i]];draw()};
 btn("선택 쪽 복제",actions).onclick=()=>run(()=>{unmodified();onChange((hasReferences(doc)?duplicateReferencePages:duplicatePages)(doc,chosen(),+count.value).doc)});
 btn("선택 쪽 삭제",actions).onclick=()=>run(()=>{unmodified();onChange((hasReferences(doc)?deleteReferencePages:deletePages)(doc,chosen()).doc)});
 btn("선택 쪽 서식 저장",actions).onclick=()=>run(()=>onPack(exportPagePack(doc,chosen()).doc));
 btn("취소",bottom).onclick=onCancel;let apply=btn("순서 적용",bottom);apply.style.background="#086151";apply.style.color="white";apply.onclick=()=>run(()=>onChange((hasReferences(doc)?reorderReferencePages:reorderPages)(doc,order).doc));draw();return{element:root,dispose:()=>host.replaceChildren()}
}

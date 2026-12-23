import {listToken,setList,replaceText} from "./rich-core.mjs";
function assertion(p,msg){if(!p)throw Error(msg)}
export function isCheckItem(doc,i){let e=doc.items[i],line=doc.meta?.objectMap?.get(i)?.get("GYO_BLOCK")??(doc.tail??"").split(/\r?\n/).find(l=>new RegExp("^GYO_BLOCK "+i+" ").test(l));return !!e&&e.kind===1&&e.w>0&&e.h>0&&Math.abs(Number(line?.split(/\s+/)[2]))===108}
export function checked(doc,i){return isCheckItem(doc,i)&&!!(doc.items[i].align&4)}
export function toggleCheck(doc,i){assertion(isCheckItem(doc,i),"체크박스를 선택하세요.");return {...doc,items:doc.items.map((e,j)=>j===i?{...e,align:e.align^4}:e)}}
export function checkVector(doc,i){if(!checked(doc,i))return null;let e=doc.items[i],w=Math.min(e.w,e.h);return{path:"M 226 508 L 385 668 C 409 693 439 693 463 668 L 782 332",x:e.x+(e.w-w)/2,y:e.y+(e.h-w)/2,w,h:w,stroke:Math.min(3.5,w*.145*72/25.4),fg:0x096a60,linecap:"round",linejoin:"round"}}
export function listEnterPlan(doc,index,from,to,{shift=false}={}){
 let e=doc.items[index];assertion(e?.kind===0&&!e.type&&e.idx===-3,"본문 목록에서만 가능합니다.");assertion(Number.isInteger(from)&&Number.isInteger(to)&&from>=0&&to>=from&&to<=e.text.length,"커서 범위 오류");
 if(shift)return{doc:replaceText(doc,index,from,to,"\n"),caret:from+1,index,kind:"soft-break"};
 let prefix=e.text.match(/^(?:\u2022|\d{1,6}\.)  /)?.[0]??"",n=prefix.match(/^\d+/)?.[0],token=listToken(e);
 if(prefix&&e.text===prefix&&from===to&&from===prefix.length)return{doc:setList(doc,index,"none"),caret:0,index,kind:"end-list"};
 let nextPrefix=n?String(Number(n)+1)+".  ":prefix;
 return{doc,index,from,to,kind:"split",nextPrefix,token,renumberFrom:n&&token?Number(n)+1:null};
}
export function bindListCheckKeys(host,{getContext,onChange,splitParagraph,onError=()=>{}}){const h=e=>{if(e.isComposing||e.keyCode===229||e.ctrlKey||e.metaKey||e.altKey)return;let c=getContext(e);if(!c)return;try{if((e.key===" "||e.key==="Enter")&&isCheckItem(c.doc,c.index)&&!c.editing){e.preventDefault();onChange(toggleCheck(c.doc,c.index),{kind:"check",index:c.index});return}if(e.key!=="Enter"||!c.editing||c.list!==true)return;let p=listEnterPlan(c.doc,c.index,c.from,c.to,{shift:e.shiftKey});if(p.kind==="split"){if(!splitParagraph)return;e.preventDefault();let r=splitParagraph(p);onChange(r.doc,r)}else{e.preventDefault();onChange(p.doc,p)}}catch(err){onError(err)}};host.addEventListener("keydown",h);return()=>host.removeEventListener("keydown",h)}

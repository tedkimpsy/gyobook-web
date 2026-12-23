import {documentDesignOperation} from './public/document-design-operation.mjs';
export function nativeDocumentDesign({run,measurePath,...opts}){
 const memo=new Map(),wrap=e=>{if(!e.text)return [''];let k=JSON.stringify([e.w,e.pt,e.step,e.bold,!!e.hangulWords,e.text]);if(!memo.has(k)){let r=run(measurePath,[e.w,e.pt,e.step,e.bold,+!!e.hangulWords,e.text].map(String)).replace(/\r/g,'');let a=r.endsWith('\n')?r.slice(0,-1):r;memo.set(k,a.split('\n').map(s=>s.match(/.{4}/g)?.map(t=>String.fromCharCode(parseInt(t,16))).join('')??''))}return memo.get(k)};
return documentDesignOperation({...opts,wrap});
}

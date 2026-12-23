import {readStarter} from './document-design.mjs';
import {mountStarterWizard} from './document-design-ui.mjs';
export function starterControls({el,doc,page,show,open,preview,apply,fetchSource,remote,modal,confirm,cancel,toast}){
 let current;try{current=readStarter(doc,page)}catch{}
 let b=el('div','start-design-panel'),which=el('div','start-design-options');
 const btn=(s,fn)=>{let n=el('button','bordered');n.type='button';n.textContent=s;n.onclick=fn;return n};
 function mount(d,pg,existing){show('문서 시작면 편집',b,null);confirm.hidden=true;cancel.hidden=true;mountStarterWizard(b,{doc:d,page:pg,edit:async(source,p,patch)=>remote(source,p,{mode:'starter',patch}).then(r=>r.doc),onPreview:(target,x,p)=>{let source=readStarter(x,p);target.replaceChildren(preview({items:source.items,images:x.images},{width:440,height:420}))},onApply:x=>apply(x,existing,pg),onCancel:()=>modal.close()})}
 if(current){mount(doc,page,true);return}
 for(let [id,label] of [['936','교재 · 장과 단원'],['937','워크북 · 필기 우선'],['938','보고서 · 자료 중심']])which.append(btn(label,async()=>{try{let d=await fetchSource(id);mount(d,0,false)}catch(e){toast(e.message)}}));
 b.append(which);show('문서 시작면',b,null);confirm.hidden=true
}

import {SpellDialog} from './spell-ui.mjs';
export function makeProofHost(h){
 let localDoc=null,modalProof=null,wizardID=0;const refs=new WeakMap();
 const storeKey='gyobook-spell-dictionary-v1';
 const load=()=>{try{const d=JSON.parse(localStorage.getItem(storeKey)||'{}');return {allow:Array.isArray(d.allow)?d.allow:[],terms:Array.isArray(d.terms)?d.terms:[],ignore:[]}}catch{return{allow:[],terms:[],ignore:[]}}};
 const save=d=>{localStorage.setItem(storeKey,JSON.stringify({allow:d.allow??[],terms:d.terms??[]}));rendered()};
 const permitted=(d,i,prechecked=false)=>{const x=d.items[i];if(!x||x.kind!==0||!x.text.trim()||x.w<=0||x.h<=0||h.editReason(d,i))return false;try{return (prechecked||!h.classifyExport(d).restricted)&&(h.tableFor(d,i)||!h.isStructured(i))}catch{return false}};
 function getDocFields(page=null){const d=h.getDoc(),rev=h.getRevision();if(h.classifyExport(d).restricted)return [];
   return d.items.flatMap((e,i)=>{if(page!==null&&e.page!==page||!permitted(d,i,true))return[];let t=h.tableFor(d,i);return[{id:String(i),title:t?(e.page+1)+'\ucabd \xb7 \ud45c '+(t.row+1)+'\ud589 '+(t.col+1)+'\uc5f4':(e.page+1)+'\ucabd \xb7 '+(e.group?'\ub3c4\ud574':'\ubcf8\ubb38'),text:e.text,revision:rev,composing:false}]})}
 function replaceDocument(r){const d=h.getDoc(),i=Number(r.fieldId),x=d.items[i];if(r.revision!==h.getRevision()||!permitted(d,i)||x.text.slice(r.start,r.end)!==r.original)return false;
  const s=x.text.slice(0,r.start)+r.replacement+x.text.slice(r.end),t=h.tableFor(d,i);
  if(t){let v=t.values.map(a=>a.slice());v[t.row][t.col]=s;return h.updateTable(t,v)}
  if(!h.questionTextFits(x,s))throw Error('\ud14d\uc2a4\ud2b8\uac00 \uc9c0\uc815\ub41c \ubc30\uce58 \ubc94\uc704\ub97c \ub118\uc2b5\ub2c8\ub2e4. \ube14\ub85d\uc758 \ud06c\uae30\ub97c \uba3c\uc800 \ub298\ub824 \uc8fc\uc138\uc694.');
  h.checkpoint();x.text=s;h.render();return true
 }
 function batchDocumentAllowed(rows){const d=h.getDoc();return rows.length>1&&rows.every(r=>r.revision===h.getRevision()&&permitted(d,Number(r.fieldId))&&!h.tableFor(d,Number(r.fieldId)))}
 function replaceManyDocument(rows){
  if(!batchDocumentAllowed(rows))return false;const d=h.getDoc(),changes=new Map();
  for(let r of rows){let i=Number(r.fieldId),e=d.items[i];if(e.text.slice(r.start,r.end)!==r.original)return false;if(!changes.has(i))changes.set(i,[]);changes.get(i).push(r)}
  let next=new Map();for(let [i,rs] of changes){let e=d.items[i],t=e.text,end=t.length;for(let r of rs.sort((a,b)=>b.start-a.start)){if(r.end>end)return false;t=t.slice(0,r.start)+r.replacement+t.slice(r.end);end=r.start}if(!h.questionTextFits(e,t))throw Error('텍스트가 지정된 배치 범위를 넘습니다. 개별 교정을 이용하거나 블록 크기를 조정하세요.');next.set(i,t)}
  h.checkpoint();for(let [i,t] of next)d.items[i].text=t;h.render();return true
 }
 function wizardBatchAllowed(rows){return rows.length>1&&rows.every(r=>r.fieldId===rows[0].fieldId)&&wizardFields().some(x=>x.id===rows[0].fieldId&&!x.composing&&rows.every(r=>r.revision===x.revision))}
 function replaceManyWizard(rows){
  if(!wizardBatchAllowed(rows))return false;let q=wizardFields().find(x=>x.id===rows[0].fieldId),t=q.text,end=t.length;
  for(let r of [...rows].sort((a,b)=>b.start-a.start)){if(r.end>end||q.text.slice(r.start,r.end)!==r.original)return false;t=t.slice(0,r.start)+r.replacement+t.slice(r.end);end=r.start}
  let n=[...h.modal.querySelectorAll('textarea,input')].find(n=>refs.get(n)?.id===q.id);if(!n)return false;n.setRangeText(t,0,n.value.length,'end');n.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertReplacementText',data:t}));return true
 }
 function makeDialog(fields,replace,batchAllowed,replaceMany){const panel=new SpellDialog({getFields:fields,replace,batchAllowed,replaceMany,loadDictionary:load,saveDictionary:save});
  if(!h.spacingAvailable){panel.spacingTab.disabled=true;panel.spacingTab.title='\ub744\uc5b4\uc4f0\uae30 \ub7f0\ud0c0\uc784 \uc5c6\uc74c'}return panel}
 function openDoc(continueExport=null){h.finishEdit();if(h.classifyExport(h.getDoc()).restricted){h.toast('\uc2dc\ud5d8\uc9c0\ub294 \ubb38\ud56d \ud3b8\uc9d1\ucc3d\uc5d0\uc11c \ub9de\ucda4\ubc95 \uac80\uc0ac\ub97c \uc2e4\ud589\ud558\uc138\uc694.');return}
  localDoc ||=makeDialog(getDocFields,replaceDocument,batchDocumentAllowed,replaceManyDocument);localDoc.dictionary={...load(),ignore:localDoc.dictionary.ignore??[]};localDoc.show(typeof continueExport==='function'?continueExport:null);return true}
 function wizardFields(){if(!h.modal.open)return[];return [...h.modal.querySelectorAll('#modal-body textarea,#modal-body input:not([type]),#modal-body input[type=text],#modal-body input[type=search]')].flatMap(n=>{
    if(n.disabled||n.readOnly||!n.value.trim()||!n.isConnected)return[];
    let r=refs.get(n);if(!r){r={id:'w'+(++wizardID),revision:1,text:n.value,node:n,composing:false};refs.set(n,r);n.spellcheck=false;n.addEventListener('compositionstart',()=>{r.composing=true;r.revision++});n.addEventListener('compositionend',()=>{r.composing=false;r.revision++});n.addEventListener('input',()=>{r.revision++;r.text=n.value})}
    if(r.text!==n.value){r.revision++;r.text=n.value}
    const label=n.getAttribute('aria-label')||n.closest('label')?.firstChild?.textContent||'\ud3b8\uc9d1 \ud14d\uc2a4\ud2b8';
    return[{id:r.id,title:label,text:n.value,revision:r.revision,composing:r.composing}]
 })}
 function replaceWizard(r){const current=wizardFields().find(v=>v.id===r.fieldId);if(!current||current.revision!==r.revision||current.composing||current.text.slice(r.start,r.end)!==r.original)return false;
  const n=[...h.modal.querySelectorAll('textarea,input')].find(n=>refs.get(n)?.id===r.fieldId);if(!n)return false;n.setRangeText(r.replacement,r.start,r.end,'end');n.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertReplacementText',data:r.replacement}));return true}
 function openWizard(){const snapshot=wizardFields();if(!snapshot.length){h.toast('\uac80\uc0ac\ud560 \uc218 \uc788\ub294 \ud14d\uc2a4\ud2b8 \ud56d\ubaa9\uc774 \uc5c6\uc2b5\ub2c8\ub2e4.');return}
 modalProof ||=makeDialog(wizardFields,replaceWizard,wizardBatchAllowed,replaceManyWizard);modalProof.dictionary={...load(),ignore:modalProof.dictionary.ignore??[]};modalProof.show()}
 const docButton=document.getElementById('spell-check'),wizardButton=document.getElementById('spell-wizard');docButton.hidden=false;docButton.onclick=openDoc;wizardButton.onclick=openWizard;
 const refreshWizardButton=()=>{if(h.modal.open){wizardButton.hidden=!!h.modal.querySelector('[data-no-spell]')||!wizardFields().length;for(const n of h.modal.querySelectorAll('textarea,input'))n.spellcheck=false}else wizardButton.hidden=true};const observe=new MutationObserver(refreshWizardButton);h.modal.addEventListener('input',refreshWizardButton);h.modal.addEventListener('compositionend',refreshWizardButton);
 observe.observe(h.modal,{attributes:true,attributeFilter:['open'],childList:true,subtree:true});
 // Proofreading is on demand. Never submit document text or paint corrections while typing/rendering.
 function rendered(){if(CSS.highlights)CSS.highlights.delete('gyo-spell')}
 function editing(t){t.spellcheck=false;t.setAttribute('autocorrect','off');t.setAttribute('autocomplete','off')}
 function editingEnd(){}
 function canReview(){const d=h.getDoc();return !h.classifyExport(d).restricted&&d.items.some((_e,i)=>permitted(d,i,true))}
 return {rendered,editing,editingEnd,openDoc,openWizard,canReview}
}

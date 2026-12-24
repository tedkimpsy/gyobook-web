/** Independent reusable spell dialog and inline controller. No automatic corrections. */
const el=(t,cls,txt)=>{const n=document.createElement(t);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
const b=(txt,action,cls='gy-spell-btn')=>{const n=el('button',cls,txt);n.type='button';n.onclick=action;return n};
export async function spellFetch(action,req){const r=await fetch(action==='spacing'?'/api/spacing':'/api/spellcheck',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(req)});if(!r.ok)throw Error('검사기를 실행하지 못했습니다.');return await r.json()}
/** Safe marks on a separate preview; no contenteditable markup / IME changes. Offsets UTF16. */
export function decorateText(node,text,findings,onClick=()=>{}){
  node.replaceChildren();let end=0;
  for(const f of [...findings].sort((a,b)=>a.start_utf16-b.start_utf16)){
    const a=f.start_utf16,z=f.end_utf16;if(a<end||z<a||z>text.length||text.slice(a,z)!==f.token)continue;
    node.append(document.createTextNode(text.slice(end,a)));
    const mark=el('mark','gy-spell-mark',a===z?'‸':text.slice(a,z));mark.tabIndex=0;mark.title='교정 후보 보기';mark.onclick=()=>onClick(f);mark.oncontextmenu=e=>{e.preventDefault();onClick(f)};mark.onkeydown=e=>{if(e.key==='Enter')onClick(f)};
    node.append(mark);end=z;
  }node.append(document.createTextNode(text.slice(end)))
}
/** Use host onFindings to paint temporary overlays, never mutate editable contents. */
export function attachInlineSpell(editor,{getField,onFindings,onError=()=>{},request=spellFetch,dictionary=()=>({allow:[],ignore:[]}),delay=350}){
  let composing=false,serial=0,timer=null;
  function cancel(){serial++;clearTimeout(timer);onFindings([])}
  function schedule(){cancel();if(composing)return;const generation=serial;timer=setTimeout(async()=>{const field=getField();try{const data=await request('spell',{text:field.text,revision:field.revision,...dictionary()});if(!composing&&serial===generation&&getField().revision===data.revision&&getField().text===field.text)onFindings(data.findings)}catch(e){if(serial===generation)onError(e)}},delay)}
  const start=()=>{composing=true;cancel()},finish=()=>{composing=false;schedule()};
  editor.addEventListener('input',schedule);editor.addEventListener('compositionstart',start);editor.addEventListener('compositionend',finish);
  return {schedule,dispose(){cancel();editor.removeEventListener('input',schedule);editor.removeEventListener('compositionstart',start);editor.removeEventListener('compositionend',finish)},get composing(){return composing}};
}
/** Deduplicated spell review; each occurrence retains its original offset and revision. */
export class SpellDialog {
 constructor({getFields,replace,batchAllowed=()=>false,replaceMany=()=>false,loadDictionary=()=>({allow:[],ignore:[],terms:[]}),saveDictionary=()=>{},request=spellFetch}){
  Object.assign(this,{getFields,replace,batchAllowed,replaceMany,loadDictionary,saveDictionary,request});this.dictionary=loadDictionary();this.serial=0;this.mode='spell';this.rows=[];this.selection=-1;this.occurrence=0;this.ignoredOnce=new Set();this.manualEdits=new Map();
  const dialog=el('dialog','gy-spell-dialog');this.dialog=dialog;const header=el('header','gy-spell-head'),title=el('div');title.append(el('h2','','맞춤법 검사'));header.append(title,b('닫기',()=>{this.cancelScan();dialog.close()},'gy-spell-close'));dialog.append(header);
  const tabs=el('div','gy-spell-tabs');this.spellTab=b('철자 · 맞춤법',()=>{this.mode='spell';this.scan()});this.spacingTab=b('띄어쓰기 검토',()=>{this.mode='spacing';this.scan()});tabs.append(this.spellTab,this.spacingTab);dialog.append(tabs);
  this.status=el('div','gy-spell-status','검사 준비');this.status.setAttribute('role','status');dialog.append(this.status);
  const grid=el('div','gy-spell-grid');this.list=el('section','gy-spell-list');this.list.setAttribute('aria-label','교정 후보');this.detail=el('section','gy-spell-detail');grid.append(this.list,this.detail);dialog.append(grid);
  const footer=el('footer','gy-spell-foot'),actions=el('div','gy-spell-footer-actions');this.continueButton=b('내보내기 계속',()=>{this.continuing=true;this.cancelScan();dialog.close()},'gy-spell-btn gy-spell-primary');this.continueButton.hidden=true;actions.append(b('다시 검사',()=>this.scan()),this.continueButton);footer.append(el('small','','오프라인 검사 · 임상·상담 용어 사전'),actions);dialog.append(footer);dialog.addEventListener('cancel',()=>this.cancelScan());dialog.addEventListener('close',()=>{if(dialog.open)return;this.cancelScan();const resume=this.continuing?this.continueExport:null;this.continuing=false;this.continueExport=null;this.continueButton.hidden=true;if(resume)queueMicrotask(resume)});document.body.append(dialog);
 }
 cancelScan(){this.serial++;}
 occurrenceKey(r){return JSON.stringify([r.fieldId,r.revision,r.start_utf16,r.end_utf16,r.token])}
 groupKey(r){return this.mode==='spacing'?this.occurrenceKey(r):JSON.stringify([r.token,r.suggestions??null])}
 select(index){this.selection=index;this.occurrence=0;this.render();this.fetchSuggestions()}
 show(continueExport=null){this.continueExport=typeof continueExport==='function'?continueExport:null;this.continuing=false;this.continueButton.hidden=!this.continueExport;this.dialog.showModal();this.scan()}
 async scan(){
  const ticket=++this.serial;this.manualEdits.clear();this.rows=[];this.selection=-1;this.occurrence=0;
  this.spellTab.classList.toggle('active',this.mode==='spell');this.spacingTab.classList.toggle('active',this.mode==='spacing');this.status.textContent=this.mode==='spacing'?'띄어쓰기 검사 중…':'맞춤법 검사 중…';this.render();
  try{
   const fields=this.getFields(),mode=this.mode,raw=[];
   if(mode==='spacing'){
    const eligible=fields.filter(q=>!q.composing),chunks=[];let offset=0;for(const q of eligible){chunks.push({...q,offset});offset+=q.text.length+1};const joined=eligible.map(q=>q.text).join('\n');
    if(joined.length>100000)throw Error('띄어쓰기 검토는 한 번에 100,000자 이하로 실행해 주세요.');
    const data=await this.request(mode,{text:joined,revision:ticket,terms:this.dictionary.terms??[]});if(ticket!==this.serial||data.revision!==ticket)return;
    for(const f of data.findings){const q=chunks.find(q=>f.start_utf16>=q.offset&&f.end_utf16<=q.offset+q.text.length);if(q&&this.getFields().find(x=>x.id===q.id)?.revision===q.revision)raw.push({...f,start_utf16:f.start_utf16-q.offset,end_utf16:f.end_utf16-q.offset,fieldId:q.id,title:q.title,revision:q.revision})}
   }else for(const q of fields){const data=await this.request(mode,{text:q.text,revision:q.revision,allow:this.dictionary.allow??[],ignore:this.dictionary.ignore??[],terms:this.dictionary.terms??[],composing:!!q.composing,suggest:false});if(ticket!==this.serial)return;if(data.revision!==q.revision||this.getFields().find(x=>x.id===q.id)?.revision!==q.revision)continue;for(const f of data.findings)raw.push({...f,fieldId:q.id,title:q.title,revision:q.revision})}
   if(ticket!==this.serial)return;
   const groups=new Map();for(const r of raw){if(this.ignoredOnce.has(this.occurrenceKey(r)))continue;const k=this.groupKey(r);if(!groups.has(k))groups.set(k,{token:r.token,suggestions:r.suggestions,occurrences:[]});groups.get(k).occurrences.push(r)}
   this.rows=[...groups.values()];this.selection=this.rows.length?0:-1;let n=this.rows.reduce((a,g)=>a+g.occurrences.length,0);this.status.textContent=this.mode==='spell'?this.rows.length+'개 단어 · '+n+'곳':n+'개의 교정 후보';this.render();await this.fetchSuggestions()
  }catch(e){if(ticket===this.serial){this.status.textContent=e.message;this.render()}}
 }
 async fetchSuggestions(){
  const group=this.rows[this.selection],r=group?.occurrences[0];if(!r||this.mode==='spacing'||group.suggestions!==undefined)return;
  const field=this.getFields().find(x=>x.id===r.fieldId);if(!field||field.revision!==r.revision)return;
  const ticket=this.serial;try{const data=await this.request('spell',{text:r.token,revision:r.revision,suggest:true,allow:[],ignore:[]});if(ticket!==this.serial)return;group.suggestions=data.findings[0]?.suggestions??[];if(this.rows[this.selection]===group)this.render()}catch{group.suggestions=[];if(this.rows[this.selection]===group)this.render()}
 }
 valid(r){const field=this.getFields().find(x=>x.id===r.fieldId);return field&&!field.composing&&field.revision===r.revision&&field.text.slice(r.start_utf16,r.end_utf16)===r.token}
 replacement(r,text){return {fieldId:r.fieldId,revision:r.revision,start:r.start_utf16,end:r.end_utf16,original:r.token,replacement:text}}
 apply(group,row,replacement,all=false){
  const rows=all?group.occurrences:[row];if(!rows.every(r=>this.valid(r))){this.status.textContent='문서가 수정되었습니다. 다시 검사합니다.';this.scan();return}
  try{let changes=rows.map(r=>this.replacement(r,replacement)),ok=all?this.replaceMany(changes):this.replace(changes[0]);if(ok===false)throw Error('교정 적용이 불가능합니다. 개별 교정을 이용하세요.');this.scan()}catch(e){this.status.textContent=e.message}
 }
 dismiss(group,row,mode){
  if(mode==='once')this.ignoredOnce.add(this.occurrenceKey(row));
  else{const key=mode==='add'?'allow':'ignore';this.dictionary[key]=[...new Set([...(this.dictionary[key]??[]),group.token])];if(mode==='add')this.saveDictionary({allow:this.dictionary.allow??[],terms:this.dictionary.terms??[]})}
  this.scan()
 }
 render(){
  this.list.replaceChildren();this.detail.replaceChildren();
  if(!this.rows.length){this.list.append(el('p','gy-empty','표시할 항목이 없습니다.'));return}
  this.rows.forEach((g,i)=>{let r=g.occurrences[0],x=b('',()=>this.select(i),'gy-spell-row'+(i===this.selection?' selected':''));x.append(el('span','gy-row-label',r.title+(g.occurrences.length>1?' · '+g.occurrences.length+'곳':'')),el('strong','gy-row-token',g.token||'공백 삽입'));this.list.append(x)});
  const group=this.rows[this.selection];if(!group)return;const row=group.occurrences[this.occurrence],field=this.getFields().find(x=>x.id===row.fieldId);if(!field)return;
  const nav=el('div','gy-occurrence-nav');nav.append(el('span','gy-field-label',row.title+' · '+(this.occurrence+1)+'/'+group.occurrences.length));if(group.occurrences.length>1){let prev=b('이전 위치',()=>{this.occurrence--;this.render()}),next=b('다음 위치',()=>{this.occurrence++;this.render()});prev.disabled=this.occurrence===0;next.disabled=this.occurrence===group.occurrences.length-1;nav.append(prev,next)}this.detail.append(nav,el('h3','',row.token||'공백 추가'));
  const prev=el('div','gy-spell-preview'),a=Math.max(0,row.start_utf16-125),z=Math.min(field.text.length,row.end_utf16+125),snippet=field.text.slice(a,z),prefix=a?'…':'',suffix=z<field.text.length?'…':'';
  decorateText(prev,prefix+snippet+suffix,[{...row,start_utf16:row.start_utf16-a+prefix.length,end_utf16:row.end_utf16-a+prefix.length}]);this.detail.append(prev);
  if(this.mode==='spacing'){const action=el('div','gy-spell-controls');action.append(b(row.replacement?'공백 추가 · 적용':'공백 제거 · 적용',()=>this.apply(group,row,row.replacement),'gy-spell-primary gy-spell-btn'),b('이 위치 무시',()=>this.dismiss(group,row,'once')));this.detail.append(action);return}
  const candidates=el('div','gy-candidate-list');const input=el('input','gy-manual');input.placeholder='직접 교정할 텍스트';let manualKey=this.occurrenceKey(row);input.value=this.manualEdits.get(manualKey)??row.token;input.oninput=()=>this.manualEdits.set(manualKey,input.value);input.setAttribute('aria-label','직접 교정할 텍스트');
  for(const sugg of group.suggestions??[])candidates.append(b(sugg,()=>{input.value=sugg;this.manualEdits.set(manualKey,sugg);input.focus()},'gy-spell-candidate'));
  if(group.suggestions===undefined)candidates.append(el('span','','후보 확인 중…'));else if(!group.suggestions.length)candidates.append(el('span','','등록된 후보가 없습니다.'));this.detail.append(candidates);
  let controls=el('div','gy-spell-controls'),editline=el('div','gy-spell-editline');editline.append(input,b('이 위치 적용',()=>this.apply(group,row,input.value),'gy-spell-btn gy-spell-primary'));
  if(group.occurrences.length>1){let all=b(group.occurrences.length+'곳 모두 적용',()=>this.apply(group,row,input.value,true));all.disabled=!this.batchAllowed(group.occurrences);all.title=all.disabled?'표 또는 여러 위자드 입력란은 개별 적용만 지원합니다.':'';editline.append(all)}
  let actions=el('div','gy-spell-actions');actions.append(b('이 위치 무시',()=>this.dismiss(group,row,'once')));if(group.occurrences.length>1)actions.append(b('모두 무시',()=>this.dismiss(group,row,'all')));actions.append(b('개인 사전에 추가',()=>this.dismiss(group,row,'add')));controls.append(editline,actions);this.detail.append(controls)
 }
}

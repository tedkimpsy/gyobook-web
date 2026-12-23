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
export class SpellDialog {
  constructor({getFields,replace,loadDictionary=()=>({allow:[],ignore:[],terms:[]}),saveDictionary=()=>{},request=spellFetch}){
    Object.assign(this,{getFields,replace,loadDictionary,saveDictionary,request});this.dictionary=loadDictionary();this.serial=0;this.mode='spell';this.rows=[];this.selection=-1;
    const dialog=el('dialog','gy-spell-dialog');this.dialog=dialog;
    const header=el('header','gy-spell-head');const title=el('div');title.append(el('h2','','맞춤법 검사'),el('p','','문서의 교정 후보를 확인하고 원하는 항목만 반영합니다.'));header.append(title,b('닫기',()=>dialog.close(),'gy-spell-close'));dialog.append(header);
    const tabs=el('div','gy-spell-tabs');this.spellTab=b('철자 · 맞춤법',()=>{this.mode='spell';this.scan()});this.spacingTab=b('띄어쓰기 검토',()=>{this.mode='spacing';this.scan()});tabs.append(this.spellTab,this.spacingTab);dialog.append(tabs);
    const status=el('div','gy-spell-status','검사 준비');status.setAttribute('role','status');this.status=status;dialog.append(status);
    const grid=el('div','gy-spell-grid');const left=el('section','gy-spell-list');left.setAttribute('aria-label','교정 후보');const right=el('section','gy-spell-detail');this.list=left;this.detail=right;grid.append(left,right);dialog.append(grid);
    const footer=el('footer','gy-spell-foot');footer.append(el('small','','원고는 외부에 전송하지 않습니다.'),b('다시 검사',()=>this.scan()));dialog.append(footer);document.body.append(dialog);
  }
  show(){this.dialog.showModal();this.scan()}
  select(index){this.selection=index;this.render()}
  async scan(){
    const ticket=++this.serial;this.rows=[];this.selection=-1;
    this.spellTab.classList.toggle('active',this.mode==='spell');this.spacingTab.classList.toggle('active',this.mode==='spacing');
    this.status.textContent=this.mode==='spacing'?'띄어쓰기 검사 중…':'맞춤법 검사 중…';this.render();
    try{const fields=this.getFields(),mode=this.mode;
      if(mode==='spacing'){
        // One one-shot Kiwi process per document; hard field boundary is a newline.
        const eligible=fields.filter(q=>!q.composing),chunks=[];let offset=0;
        for(const q of eligible){chunks.push({...q,offset});offset+=q.text.length+1}
        const joined=eligible.map(q=>q.text).join('\n');
        if(joined.length>100000)throw Error('띄어쓰기 검토는 한 번에 100,000자 이하로 실행해 주세요.');
        const data=await this.request(mode,{text:joined,revision:ticket,terms:this.dictionary.terms??[]});
        if(ticket!==this.serial||data.revision!==ticket)return;
        for(const f of data.findings){const q=chunks.find(q=>f.start_utf16>=q.offset&&f.end_utf16<=q.offset+q.text.length);
          if(q&&this.getFields().find(x=>x.id===q.id)?.revision===q.revision)this.rows.push({...f,start_utf16:f.start_utf16-q.offset,end_utf16:f.end_utf16-q.offset,fieldId:q.id,title:q.title,revision:q.revision})}
      }else for(const q of fields){const data=await this.request(mode,{text:q.text,revision:q.revision,allow:this.dictionary.allow??[],ignore:this.dictionary.ignore??[],terms:this.dictionary.terms??[],composing:!!q.composing,suggest:false});
        if(ticket!==this.serial)return;
        if(data.revision!==q.revision||this.getFields().find(x=>x.id===q.id)?.revision!==q.revision)continue;
        for(const f of data.findings)this.rows.push({...f,fieldId:q.id,title:q.title,revision:q.revision});
      }
      if(ticket!==this.serial)return;this.selection=this.rows.length?0:-1;this.status.textContent=this.rows.length+'개의 교정 후보';this.render();await this.fetchSuggestions()
    }catch(e){if(ticket===this.serial){this.status.textContent=e.message;this.render()}}
  }
  async fetchSuggestions(){const row=this.rows[this.selection];if(!row||this.mode==='spacing'||row.suggestions!==undefined)return;
    const field=this.getFields().find(x=>x.id===row.fieldId);if(!field||field.revision!==row.revision)return;
    const ticket=this.serial;try{const data=await this.request('spell',{text:row.token,revision:row.revision,suggest:true,allow:[],ignore:[]});
      if(ticket!==this.serial||this.rows[this.selection]!==row)return;row.suggestions=data.findings[0]?.suggestions??[];this.render();
    }catch{}
  }
  apply(row,replacement){
    const field=this.getFields().find(x=>x.id===row.fieldId);
    if(!field||field.revision!==row.revision||field.text.slice(row.start_utf16,row.end_utf16)!==row.token){this.status.textContent='문서가 수정되었습니다. 다시 검사합니다.';this.scan();return}
    try{if(this.replace({fieldId:row.fieldId,revision:row.revision,start:row.start_utf16,end:row.end_utf16,original:row.token,replacement})===false)throw Error('교정 적용이 불가능합니다.');this.scan()}catch(e){this.status.textContent=e.message}
  }
  dismiss(row,add=false){const key=add?'allow':'ignore';this.dictionary[key]=[...new Set([...(this.dictionary[key]??[]),row.token])];if(add){this.saveDictionary({allow:this.dictionary.allow??[],terms:this.dictionary.terms??[]})}this.scan()}
  render(){
    this.list.replaceChildren();this.detail.replaceChildren();
    if(!this.rows.length){this.list.append(el('p','gy-empty','표시할 항목이 없습니다.'));return}
    this.rows.forEach((r,i)=>{const x=b('',()=>{this.select(i);this.fetchSuggestions()},'gy-spell-row'+(i===this.selection?' selected':''));x.append(el('span','gy-row-label',r.title),el('strong','gy-row-token',r.token||'공백 삽입'));this.list.append(x)});
    const row=this.rows[this.selection];if(!row)return;const field=this.getFields().find(x=>x.id===row.fieldId);if(!field)return;
    this.detail.append(el('span','gy-field-label',row.title),el('h3','',row.token||'공백 추가'));
    const prev=el('div','gy-spell-preview');decorateText(prev,field.text,[row]);this.detail.append(prev);
    if(this.mode==='spacing'){this.detail.append(el('p','','띄어쓰기 제안'),b(row.replacement?'공백 추가 · 적용':'공백 제거 · 적용',()=>this.apply(row,row.replacement),'gy-spell-primary gy-spell-btn'))}
    else{
      this.detail.append(el('p','','교정 후보'));
      const candidates=el('div','gy-candidate-list');for(const sugg of row.suggestions??[])candidates.append(b(sugg,()=>this.apply(row,sugg),'gy-spell-candidate'));
      if(!row.suggestions)candidates.append(el('span','','후보 확인 중…'));else if(!row.suggestions.length)candidates.append(el('span','','등록된 후보가 없습니다.'));this.detail.append(candidates);
      const input=el('input','gy-manual');input.placeholder='직접 교정할 텍스트';input.value=row.token;input.setAttribute('aria-label','직접 교정할 텍스트');this.detail.append(input,b('선택한 교정 적용',()=>this.apply(row,input.value),'gy-spell-btn gy-spell-primary'));
      const controls=el('div','gy-spell-actions');controls.append(b('무시',()=>this.dismiss(row)),b('개인 사전에 추가',()=>this.dismiss(row,true)));this.detail.append(controls)
    }
  }
}

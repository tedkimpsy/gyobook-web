export const normalize=s=>String(s??'').normalize('NFKC').toLocaleLowerCase('ko').replace(/[\s\p{P}\p{S}]/gu,'');
const initials=s=>Array.from(String(s??'')).map(c=>{let n=c.charCodeAt(0)-0xac00;return n>=0&&n<11172?'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[Math.floor(n/588)]:c;}).join('');
export function searchCommands(commands,query){
 const q=normalize(query);if(!q)return commands;
 if(/^(?:b|tb|t)\d{2}$/.test(q)){const exact=commands.flatMap(c=>{let ts=c.templateIds.filter(t=>normalize(t.code)===q);return ts.length?[{...c,templateIds:ts,label:ts[0].name,hint:ts[0].code,exactTemplateCode:ts[0].code}]:[]});if(exact.length)return exact;}
 if(/^\d+$/.test(q)){const exact=commands.find(c=>String(c.id)===q);if(exact)return [exact,...commands.filter(c=>c!==exact&&String(c.id).includes(q))];}
 return commands.map((c,index)=>{const labels=c.labels.map(normalize),keys=[...labels,normalize(c.hint),normalize(c.aliases),...c.occurrences.map(o=>normalize(o.section+' '+o.searchKeys)),...c.templateIds.map(t=>normalize(t.code+' '+t.name))];
 const score=labels.includes(q)?0:labels.some(x=>x.startsWith(q))?1:labels.some(x=>x.includes(q))?2:keys.some(x=>x.startsWith(q))?3:keys.some(x=>x.includes(q))?4:c.labels.some(x=>normalize(initials(x)).includes(q))?5:99;
 return {c,score,index};}).filter(x=>x.score<99).sort((a,b)=>a.score-b.score||a.index-b.index).map(x=>x.c);
}
export function commandSections(commands,surface='all-tools'){
 const groups=new Map();
 for(const c of commands)for(const o of c.occurrences)if(o.surface===surface){if(!groups.has(o.section))groups.set(o.section,new Map());groups.get(o.section).set(c.id,{...c,label:o.label,hint:o.hint||c.hint,order:o.order});}
 return [...groups].map(([name,cs])=>({name,commands:[...cs.values()].sort((a,b)=>a.order-b.order)}));
}
const element=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const icon=(type)=>{const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','17');svg.setAttribute('height','17');svg.setAttribute('aria-hidden','true');const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',({search:'m20 20-4.3-4.3 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',close:'M6 6l12 12M18 6 6 18',right:'m9 6 6 6-6 6',back:'m15 6-6 6 6 6',sheet:'M7 3h8l4 4v14H5V3h2m8 0v5h5M8 12h8M8 16h6',tool:'M4 5h16M4 12h16M4 19h16'})[type]||'M4 5h16M4 12h16');p.setAttribute('stroke','currentColor');p.setAttribute('stroke-width','1.6');p.setAttribute('fill','none');p.setAttribute('stroke-linecap','round');p.setAttribute('stroke-linejoin','round');svg.append(p);return svg;};
let serial=0;
export function mountCommandPalette(host,{commands,onPick,previewProvider=async()=>null,capability=()=>({enabled:false,reason:'이 플랫폼에서 실행 기능이 연결되지 않았습니다.'}),surface='all-tools',onClose=()=>{},triggerSlash=true}){
 const id='gyo-command-'+(++serial),lookup=new Map(commands.map(c=>[c.id,c])),groups=commandSections(commands,surface);
 const root=element('section','gcp');root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-label','명령 검색');root.setAttribute('aria-modal','true');
 const header=element('div','gcp-head'),searchBox=element('div','gcp-search');searchBox.append(icon('search'));
 const input=element('input');input.type='search';input.placeholder='명령 또는 서식 검색';input.setAttribute('aria-label','명령 또는 서식 검색');input.setAttribute('role','combobox');input.setAttribute('aria-autocomplete','list');input.setAttribute('aria-expanded','false');input.setAttribute('aria-controls',id+'-list');searchBox.append(input);
 const close=element('button','gcp-icon');close.type='button';close.setAttribute('aria-label','닫기');close.append(icon('close'));header.append(searchBox,close);
 const body=element('div','gcp-body'),nav=element('nav','gcp-nav'),navTitle=element('h3','gcp-label','명령 분류'),navList=element('div','gcp-navlist');nav.append(navTitle,navList);
 const main=element('div','gcp-main'),mainHeader=element('div','gcp-section'),back=element('button','gcp-back');back.type='button';back.append(icon('back'));back.setAttribute('aria-label','상위 메뉴');back.hidden=true;const mainTitle=element('h3','gcp-label'),count=element('span','gcp-count');mainHeader.append(back,mainTitle,count);
 const compact=element('select','gcp-compact-category');compact.setAttribute('aria-label','명령 분류');for(const [index,g] of groups.entries()){const option=element('option','',g.name);option.value=String(index);compact.append(option)}
 const previewToggle=element('button','gcp-preview-toggle','미리보기');previewToggle.type='button';previewToggle.setAttribute('aria-controls',id+'-preview');previewToggle.setAttribute('aria-expanded','false');mainHeader.append(compact,previewToggle);
 const list=element('div','gcp-list');list.id=id+'-list';list.setAttribute('role','listbox');main.append(mainHeader,list);
 const preview=element('aside','gcp-preview'),previewTitle=element('h3','gcp-label','미리보기'),previewBox=element('div','gcp-previewbox'),previewMeta=element('div','gcp-meta');preview.id=id+'-preview';preview.append(previewTitle,previewBox,previewMeta);body.append(nav,main,preview);
 const foot=element('footer','gcp-foot');for(const [key,label] of [['↑↓','이동'],['←→','분류'],['Enter','선택'],['Esc','닫기']]){const s=element('span');s.append(element('kbd','',key),document.createTextNode(' '+label));foot.append(s);}
 const status=element('div','gcp-sr');status.setAttribute('aria-live','polite');root.append(header,body,foot,status);host.append(root);
 let selectedGroup=0,scope='list',active=0,visible=[],stack=[],previewToken=0,lastFocus=null,openState=false,keyboardMode=false;
 const cap=c=>{if(c.route==='cascade'&&c.children?.length)return {enabled:true,reason:'하위 메뉴'};let a=capability(c);return typeof a==='boolean'?{enabled:a,reason:a?'':'이 플랫폼에서 지원하지 않습니다.'}:a??{enabled:false,reason:'이 플랫폼에서 지원하지 않습니다.'};};
 const backdrop=element('div','gcp-backdrop');backdrop.hidden=true;root.before(backdrop);
 const setPreview=on=>{root.classList.toggle('gcp-show-preview',on);previewToggle.setAttribute('aria-expanded',String(on));previewToggle.textContent=on?'목록 보기':'미리보기'};
 previewToggle.addEventListener('click',()=>setPreview(!root.classList.contains('gcp-show-preview')));
 compact.addEventListener('change',()=>{selectedGroup=Number(compact.value);scope='list';stack=[];input.value='';setPreview(false);render();input.focus({preventScroll:true})});
 backdrop.addEventListener('click',()=>closePalette('outside'));
 function current(){return visible[active];}
 function showPreview(c){
  const token=++previewToken;previewBox.replaceChildren();previewMeta.replaceChildren();
  if(!c){previewBox.append(element('p','gcp-empty','명령을 선택하면 설명과 미리보기가 표시됩니다.'));return;}
  const state=cap(c);previewMeta.append(element('div','gcp-previewname',c.label));
  if(c.hint)previewMeta.append(element('span','gcp-shortcut',c.hint));
  if(!state.enabled)previewMeta.append(element('p','gcp-reason',state.reason||'아직 지원하지 않는 명령입니다.'));
  else if(c.route==='cascade')previewMeta.append(element('p','gcp-reason','하위 명령 '+c.children.length+'개'));
  if(c.templateIds?.length)previewMeta.append(element('p','gcp-extra',c.templateIds.length+'개 원본 서식 연결'));
  previewBox.append(element('p','gcp-empty',c.templateIds?.length?'미리보기 불러오는 중…':'이 명령에 연결된 서식 미리보기가 없습니다.'));
  Promise.resolve(previewProvider(c,{signalToken:token,template:c.templateIds?.find(t=>t.role!=='legacy-data-only')})).then(v=>{
   if(token!==previewToken||!openState)return;previewBox.replaceChildren();
   if(v instanceof Node)previewBox.append(v);
   else if(typeof v==='string'&&v){const img=element('img');img.src=v;img.alt=c.label+' 원본 미리보기';previewBox.append(img);}
   else previewBox.append(element('p','gcp-empty','미리보기를 제공하지 않는 명령입니다.'));
  }).catch(()=>{if(token===previewToken){previewBox.replaceChildren(element('p','gcp-empty','미리보기를 불러오지 못했습니다.'));}});
 }
 function select(i,scroll=true){if(!visible.length){active=0;input.removeAttribute('aria-activedescendant');showPreview(null);return;}active=Math.max(0,Math.min(i,visible.length-1));for(const [j,row] of [...list.children].entries()){row.classList.toggle('is-active',j===active);row.setAttribute('aria-selected',String(j===active));}const row=list.children[active];input.setAttribute('aria-activedescendant',row.id);if(scroll)row.scrollIntoView({block:'nearest'});showPreview(current());}
 function navRender(){const oldScroll=navList.scrollTop;navList.replaceChildren();groups.forEach((g,i)=>{const b=element('button','gcp-category');b.type='button';b.dataset.groupIndex=i;b.append(element('span','',g.name),icon('right'));b.classList.toggle('is-active',!input.value&&selectedGroup===i);b.setAttribute('aria-current',!input.value&&selectedGroup===i?'true':'false');b.addEventListener('click',()=>{selectedGroup=i;scope='list';stack=[];input.value='';render();input.focus();});navList.append(b);});navList.scrollTop=oldScroll;}
 function render(){
  if(input.value){visible=searchCommands(commands,input.value);mainTitle.textContent='검색 결과';}
  else if(stack.length){const c=stack.at(-1);visible=c.children.map(i=>lookup.get(i)).filter(Boolean);mainTitle.textContent=c.label;}
  else{visible=groups[selectedGroup]?.commands??[];mainTitle.textContent=groups[selectedGroup]?.name??'전체 명령';}
  compact.value=String(selectedGroup);compact.hidden=!!input.value||!!stack.length;count.textContent=String(visible.length);back.hidden=!stack.length;list.replaceChildren();navRender();visible.forEach((c,i)=>{
    const state=cap(c),r=element('div','gcp-row');r.id=id+'-row-'+i;r.dataset.commandId=c.id;r.setAttribute('role','option');r.setAttribute('aria-disabled',String(!state.enabled));r.tabIndex=-1;r.classList.toggle('is-disabled',!state.enabled);
    const glyph=element('span','gcp-glyph');glyph.append(icon(c.templateIds?.length?'sheet':'tool'));r.append(glyph);
    const title=element('span','gcp-row-label',c.label);title.title=c.label;r.append(title);
    if(c.route==='cascade'&&c.children?.length)r.append(icon('right'));else if(c.hint)r.append(element('span','gcp-hint',c.hint));
    if(!state.enabled){const reason=state.reason||'현재 선택에서는 사용할 수 없습니다.';r.title=reason;r.setAttribute('aria-description',reason);r.append(element('span','gcp-state','사용 불가'))}r.addEventListener('pointerdown',e=>e.preventDefault());r.addEventListener('click',()=>{scope='list';select(i,false);pick();});list.append(r);
  });if(!visible.length){let msg=element('p','gcp-empty','검색 결과가 없습니다.');msg.setAttribute('role','status');list.append(msg)}active=0;list.scrollTop=0;select(0,false);status.textContent=visible.length+'개 명령';
 }
 async function pick(){const c=current();if(!c)return;const state=cap(c);if(!state.enabled){status.textContent=state.reason;return;}
  if(c.route==='cascade'&&c.children?.length){stack.push(c);input.value='';let best=-1;for(let j=0;j<groups.length;j++){const overlap=groups[j].commands.filter(x=>c.children.includes(x.id)).length;if(overlap>best){best=overlap;selectedGroup=j;}}scope='list';render();navList.children[selectedGroup]?.scrollIntoView({block:'nearest'});return;}
  try{const ok=await onPick?.(c,{template:c.templateIds?.find(t=>t.insert&&t.role!=='legacy-data-only')||null});if(ok!==false)closePalette('selected');else status.textContent='실행되지 않았습니다.';}catch(e){status.textContent='실행할 수 없습니다. '+String(e?.message??e);}
 }
 function pop(){if(stack.length){stack.pop();render();return;}scope='nav';navList.children[selectedGroup]?.scrollIntoView({block:'nearest'});}
 function key(e){
  if(e.isComposing)return;keyboardMode=true;
  if(e.key==='Escape'){e.preventDefault();closePalette('escape');return;}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const delta=e.key==='ArrowDown'?1:-1;if(scope==='nav'&&!input.value&&!stack.length){selectedGroup=Math.max(0,Math.min(groups.length-1,selectedGroup+delta));render();navList.children[selectedGroup]?.scrollIntoView({block:'nearest'});}else select(active+delta);return;}
  if(e.key==='ArrowRight'&&!input.value){e.preventDefault();if(scope==='nav'){scope='list';select(0);}else if(current()?.route==='cascade')pick();return;}
  if(e.key==='ArrowLeft'&&!input.value){e.preventDefault();pop();return;}
  if(e.key==='Enter'){e.preventDefault();if(scope==='nav'){scope='list';select(0);}else pick();return;}
 }
 function openPalette(query='',launcher=document.activeElement){if(openState)return;lastFocus=launcher;openState=true;root.hidden=false;backdrop.hidden=false;setPreview(false);input.setAttribute('aria-expanded','true');input.value=query;scope='list';stack=[];selectedGroup=0;render();input.focus();}
 function closePalette(reason='close'){if(!openState)return;openState=false,keyboardMode=false;++previewToken;root.hidden=true;backdrop.hidden=true;setPreview(false);input.setAttribute('aria-expanded','false');const trigger=lastFocus?.isConnected?lastFocus:null,panel=trigger?.closest('.ribbon-overflow-panel'),toggle=panel&&document.querySelector('button[aria-controls="'+panel.id+'"]');
  const target=trigger?.getClientRects().length?trigger:toggle?.getClientRects().length?toggle:null;
  if(target)target.focus({preventScroll:true});onClose(reason);}
 function globalKey(e){if(openState)return;if(triggerSlash&&e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.isComposing){const el=e.target;if(el?.tagName==='INPUT'||el?.tagName==='TEXTAREA'||el?.isContentEditable)return;e.preventDefault();openPalette();}}
 root.addEventListener('pointermove',e=>{if(e.movementX===0&&e.movementY===0)return;keyboardMode=false;const b=e.target.closest('.gcp-category'),r=e.target.closest('.gcp-row');if(b&&!input.value&&!stack.length&&selectedGroup!==Number(b.dataset.groupIndex)){selectedGroup=Number(b.dataset.groupIndex);scope='nav';render();}else if(r){const i=[...list.children].indexOf(r);if(i>=0&&i!==active){scope='list';select(i,false);}}});input.addEventListener('input',()=>{scope='list';stack=[];render();});root.addEventListener('keydown',e=>{
   if(e.isComposing)return;
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closePalette('escape');return}
   if(e.key==='Tab'){const focusables=[...root.querySelectorAll('input,button,select,[tabindex="0"]')].filter(x=>!x.disabled&&x.getClientRects().length);if(!focusables.length)return;const i=focusables.indexOf(document.activeElement);if(i<0||(!e.shiftKey&&i===focusables.length-1)||(e.shiftKey&&i===0)){e.preventDefault();focusables[e.shiftKey?focusables.length-1:0].focus({preventScroll:true})}e.stopPropagation();return}
   if(e.target===input){key(e);if(e.defaultPrevented)e.stopPropagation()}
 });back.addEventListener('click',()=>{pop();input.focus();});close.addEventListener('click',()=>closePalette());document.addEventListener('keydown',globalKey);
 return {open:openPalette,close:closePalette,destroy(){document.removeEventListener('keydown',globalKey);backdrop.remove();root.remove();},search(q){input.value=q;scope='list';stack=[];render();},snapshot(){return {open:openState,group:groups[selectedGroup]?.name,scope,activeId:current()?.id,ids:visible.map(c=>c.id),stack:stack.map(c=>c.id)}},root};
}

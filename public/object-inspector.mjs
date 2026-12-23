import * as ops from './object-ops.mjs';
export function mountObjectInspector(host,{getDoc,getPage,getSelection,onCommit,measureText,confirmDetach=()=>false}){
 const root=document.createElement('section');root.className='gobj';root.setAttribute('aria-label','개체 편집');host.append(root);
 const head=document.createElement('h2');head.textContent='개체 편집';const status=document.createElement('p');status.className='gobj-status';status.setAttribute('aria-live','polite');const tools=document.createElement('div');tools.className='gobj-tools';const fields=document.createElement('div');fields.className='gobj-fields';root.append(head,status,tools,fields);
 const action=async fn=>{try{const r=await fn(getDoc(),getSelection(),getPage());if(r&&await onCommit(r)!==false){refresh();status.textContent='적용했습니다.';}}catch(e){status.textContent=String(e.message??e);}};
 const buttons=[];
 function button(label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',()=>action(fn));tools.append(b);buttons.push(b);}
 button('그룹 묶기',(d,s,p)=>ops.group(d,s,p));button('그룹 풀기',async(d,s,p)=>{try{return ops.ungroup(d,s,p);}catch(e){if(!ops.selection(d,s,p).every(i=>ops.canEdit(d,i,{detachVisual:true}).enabled))throw e;if(await confirmDetach(e.message))return ops.ungroup(d,s,p,{detachVisual:true});throw e;}});
 for(const [l,k] of [['왼쪽 맞춤','left'],['가로 가운데','hcenter'],['오른쪽 맞춤','right'],['위쪽 맞춤','top'],['세로 가운데','vcenter'],['아래쪽 맞춤','bottom']])button(l,(d,s,p)=>ops.alignSelection(d,s,p,k));
 for(const [l,k] of [['가로 균등','x'],['세로 균등','y']])button(l,(d,s,p)=>ops.distributeSelection(d,s,p,k));
 for(const [l,k] of [['맨 앞으로','front'],['맨 뒤로','back']])button(l,(d,s,p)=>ops.orderSelection(d,s,p,k));
 function refresh(){
  const d=getDoc(),ids=getSelection();fields.replaceChildren();const n=ids.length;
  buttons.forEach(b=>b.disabled=!n);if(!n){status.textContent='편집할 개체를 선택하세요.';return;}
  const reason=ids.map(i=>ops.canEdit(d,i)).find(r=>!r.enabled);const groups=new Set(ids.map(i=>d.items[i].group||'i'+i));buttons[0].disabled=!!reason||groups.size<2;buttons[1].disabled=groups.size!==1||!d.items[ids[0]].group;for(let i=2;i<8;i++)buttons[i].disabled=!!reason||groups.size<2;for(let i=8;i<10;i++)buttons[i].disabled=!!reason||groups.size<3;for(let i=10;i<buttons.length;i++)buttons[i].disabled=!!reason;status.textContent=n+'개 선택'+(reason?' · '+reason.reason:'');
  if(n!==1||d.items[ids[0]].group){
   if(reason)return;const selected=ops.selection(d,ids,getPage()),b=ops.bounds(d,selected),form=document.createElement('form');form.className='gobj-form';fields.append(form);
   const values={};for(const [key,label,val] of [['x','X (mm)',b.l],['y','Y (mm)',b.t],['w','너비 (mm)',b.w],['h','높이 (mm)',b.h]]){const l=document.createElement('label'),a=document.createElement('input');l.textContent=label;a.type='number';a.step='any';a.value=Number(val.toFixed(3));a.setAttribute('aria-label',label);l.append(a);form.append(l);values[key]={a,val}};
   const scale=document.createElement('label'),lock=document.createElement('input');lock.type='checkbox';lock.checked=true;scale.className='gobj-lock';scale.append(lock,document.createTextNode('비율 유지'));form.append(scale);const scaleOther=(a,c)=>{if(lock.checked)values[c].a.value=Number((Number(values[a].a.value)*values[c].val/values[a].val).toFixed(6))};values.w.a.oninput=()=>scaleOther('w','h');values.h.a.oninput=()=>scaleOther('h','w');
   const commit=document.createElement('button');commit.type='submit';commit.textContent='위치·크기 적용';form.append(commit);form.onsubmit=ev=>{ev.preventDefault();action(d=>{const v=Object.fromEntries(Object.entries(values).map(([k,o])=>[k,Number(o.a.value)]));let result={doc:d,selection:selected};if(Math.abs(v.w-b.w)>.001||Math.abs(v.h-b.h)>.001){const factor=v.w/b.w;result=ops.resizeSelection(d,selected,getPage(),v.w,lock.checked?b.h*factor:v.h,{uniform:lock.checked,measureText});}if(Math.abs(v.x-b.l)>.001||Math.abs(v.y-b.t)>.001)result=ops.moveSelection(result.doc,result.selection,getPage(),v.x-b.l,v.y-b.t);return result;})};return;
  }
  const i=ids[0],e=d.items[i];if(!ops.canEdit(d,i).enabled)return;
  const form=document.createElement('form');form.className='gobj-form';fields.append(form);const values={};
  function input(label,key,type='number'){let row=document.createElement('label');row.textContent=label;let a=document.createElement(type==='textarea'?'textarea':'input');a.setAttribute('aria-label',label);if(type!=='textarea')a.type=type;if(type==='number'){a.step='any';a.value=e[key];}else if(type==='color'){a.value='#'+Math.max(0,e[key]).toString(16).padStart(6,'0');}else a.value=e[key];row.append(a);form.append(row);values[key]={a,original:a.value,type};}
  input('X (mm)','x');input('Y (mm)','y');input('너비 (mm)','w');input('높이 (mm)','h');input('선 두께 (pt)','stroke');if(e.fg>=0)input(e.kind===0?'글자색':'선 색','fg','color');if(e.bg>=0)input('채우기','bg','color');if(e.kind===0){input('글자 크기','pt');input('내용','text','textarea');}if(e.kind===8)input('벡터 경로 M/L/C/Z','text','textarea');
  const save=document.createElement('button');save.type='submit';save.textContent='개별 요소 적용';form.append(save);
  form.onsubmit=ev=>{ev.preventDefault();const change={};for(const [k,v]of Object.entries(values)){if(v.a.value===v.original)continue;change[k]=v.type==='number'?Number(v.a.value):v.type==='color'?parseInt(v.a.value.slice(1),16):v.a.value;}action(d=>ops.editPart(d,i,change,{measureText}));};
 }
 refresh();return {refresh,destroy(){root.remove();},root};
}
export function bindSelectionSurface(surface,{getDoc,getPage,getSelection,onSelect}){
 const click=e=>{const hit=e.target.closest('[data-object-index]');if(!hit){if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey)onSelect([]);return;}const i=Number(hit.dataset.objectIndex);try{const picked=ops.selection(getDoc(),[i],getPage()),old=new Set(getSelection());if(e.ctrlKey||e.metaKey){if(picked.every(j=>old.has(j)))picked.forEach(j=>old.delete(j));else picked.forEach(j=>old.add(j));onSelect([...old].sort((a,b)=>a-b));}else if(e.shiftKey){picked.forEach(j=>old.add(j));onSelect([...old].sort((a,b)=>a-b));}else onSelect(picked);}catch{}};
 surface.addEventListener('click',click);return ()=>surface.removeEventListener('click',click);
}


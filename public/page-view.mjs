export function createPageView(host){
 const {workspace,paper,dimensions}=host;const revisions=new WeakMap();function paint(pg,p){let key=host.previewRevision?.(pg);if(key!=null&&p.hasChildNodes()&&revisions.get(p)===key)return;let transform=p.style.transform;if(transform)p.style.transform='none';try{host.drawPreview(pg,p)}finally{if(transform)p.style.transform=transform}if(key!=null)revisions.set(p,key);else revisions.delete(p)}function clear(p){host.clearPreview(p);revisions.delete(p)}
 let mode='single',cover=true,stage=null,slots=[],previews=[],rows=[],observer=null,signature='',active=-1,scrollTimer,freeze=0,userWheelUntil=0;
 const dispose=()=>{observer?.disconnect();observer=null;for(let p of previews)clear(p);previews=[];slots=[];rows=[];stage?.remove();stage=null;signature=''};
 function build(next){
  const oldParent=paper.parentElement;
  if(oldParent!==workspace)workspace.append(paper);
  dispose();
  paper.hidden=false;if(mode==='single'){paper.classList.remove('view-active-paper');return}
  stage=document.createElement('section');stage.className='page-view '+(mode==='facing'?'page-facing':mode==='overview'?'page-overview':'page-continuous');stage.setAttribute('aria-label',mode==='facing'?'맞쪽 보기':mode==='overview'?'여러 페이지 개요':'연속 쪽 보기');workspace.append(stage);
  let row;const style=getComputedStyle(workspace),available=Math.max(50,workspace.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)),cell=Math.max(40,Math.min(available-10,208*host.scale()*25.4/96)),cols=Math.max(1,Math.floor((available+20)/(cell+30)));
  const blank=d=>{let z=document.createElement('div');z.className='page-spread-blank';z.setAttribute('aria-hidden','true');z.style.width=d.w*host.scale()+'px';z.style.height=d.h*host.scale()+'px';row.append(z)};
  for(let pg=0;pg<host.count();pg++){
   if(mode==='continuous'||mode==='overview'&&pg%cols===0||mode==='facing'&&(pg===0||(cover?pg%2===1:pg%2===0))){row=document.createElement('div');row.className='page-view-row';stage.append(row);rows.push({node:row,slots:[]})}
   if(mode==='facing'&&cover&&pg===0&&host.count()>1)blank(dimensions(pg));
   let slot=document.createElement('div'),preview=document.createElement('div'),label=document.createElement('span'),d=dimensions(pg);
   slot.className='page-view-slot';slot.dataset.page=pg;preview.className='paper page-preview';preview.dataset.page=pg;preview.style.width=d.w*host.scale()+'px';preview.style.height=d.h*host.scale()+'px';label.className='page-view-label';label.textContent=(pg+1)+'쪽';if(mode==='overview'){let frame=document.createElement('div'),factor=cell/Math.max(d.w,d.h)/host.scale();frame.className='page-overview-frame';frame.style.width=d.w*host.scale()*factor+'px';frame.style.height=d.h*host.scale()*factor+'px';preview.style.transform='scale('+factor+')';preview.style.transformOrigin='top left';frame.append(preview);slot.style.width=(cell+10)+'px';slot.append(frame,label);slot.tabIndex=0;slot.setAttribute('role','button');slot.setAttribute('aria-label',(pg+1)+'쪽 선택');slot.addEventListener('keydown',ev=>{let step=ev.key==='ArrowLeft'?-1:ev.key==='ArrowRight'?1:ev.key==='ArrowUp'?-cols:ev.key==='ArrowDown'?cols:0;if(step){ev.preventDefault();let i=Math.max(0,Math.min(host.count()-1,pg+step));host.activate(i,{scroll:false,explicit:false});slots[i]?.focus();jump(i)}else if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();host.openPage(pg)}});slot.addEventListener('dblclick',()=>host.openPage(pg))}else slot.append(preview,label);row.append(slot);slots.push(slot);rows.at(-1).slots.push({i:pg,s:slot});previews.push(preview);
   if(mode==='facing'&&pg===host.count()-1&&host.count()>1&&((cover&&pg%2===1)||(!cover&&pg%2===0)))blank(d);
   preview.addEventListener('pointerdown',ev=>{if(host.isEditing()&&host.canActivate())ev.preventDefault()});preview.addEventListener('click',ev=>{if(!host.canActivate())return;if(mode==='overview'){if(pg!==active)host.activate(pg,{scroll:false,explicit:false});slot.focus();return}const e=ev.target.closest('[data-index]');let i=e?Number(e.dataset.index):-1,offset=e&&e.classList.contains('text')?host.pointCaret?.(i,e,ev)??null:null;host.activate(pg,{index:i,caret:offset,scroll:false,explicit:true})});
   if(mode==='overview')slot.addEventListener('click',ev=>{if(!preview.contains(ev.target)&&host.canActivate()&&pg!==active)host.activate(pg,{scroll:false,explicit:false});slot.focus()});
  }
  observer=new IntersectionObserver(entries=>{for(let b of entries){let p=Number(b.target.dataset.page),preview=previews[p];if(!preview||p===active&&mode!=='overview')continue;if(b.isIntersecting){if(!preview.hasChildNodes())paint(p,preview)}else clear(preview)}},{root:workspace,rootMargin:'350px 350px 350px 350px'});for(let slot of slots)observer.observe(slot);
  signature=next;
 }
 function sync(pg){
  let d=Array.from({length:host.count()},(_,i)=>dimensions(i)),next=JSON.stringify([mode,cover,host.scale(),mode==='overview'?workspace.clientWidth:0,d]);
  if(mode==='single'){if(stage||paper.parentElement!==workspace)build(next);paper.hidden=false;active=pg;return}
  if(!stage||signature!==next)build(next);
  if(mode==='overview'){paper.hidden=true;active=pg;for(let [i,s]of slots.entries()){s.classList.toggle('active-view-page',i===pg);s.setAttribute('aria-pressed',String(i===pg))}if(previews[pg])paint(pg,previews[pg]);return}paper.hidden=false;if(active!==pg){if(active>=0&&previews[active]){let old=previews[active];old.hidden=false;paint(active,old)}active=pg;}
  let target=slots[pg];if(target){paper.classList.add('view-active-paper');previews[pg].hidden=true;clear(previews[pg]);target.insertBefore(paper,target.lastChild)}
  for(let [i,s]of slots.entries())s.classList.toggle('active-view-page',i===pg);
 }
 function refreshVisible(){if(mode==='single')return;for(let [i,p]of previews.entries())if((i!==active||mode==='overview')&&!p.hidden&&p.hasChildNodes())paint(i,p)}
 function jump(pg,behavior='auto'){if(mode==='single')return;let slot=slots[pg];if(!slot)return;clearTimeout(scrollTimer);userWheelUntil=0;freeze=performance.now()+250;slot.scrollIntoView({block:'nearest',inline:'nearest',behavior});}
 function setCover(v,pg){cover=!!v;active=-1;sync(pg);jump(pg)}
 function setMode(v,pg){if(!['single','continuous','facing','overview'].includes(v))return;mode=v;active=-1;sync(pg);jump(pg)}
 workspace.addEventListener('wheel',()=>{userWheelUntil=performance.now()+500},{passive:true});
 workspace.addEventListener('scroll',()=>{let now=performance.now();if(mode==='single'||mode==='overview'||host.busy()||(now<freeze&&now>userWheelUntil))return;clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{if(mode==='single'||mode==='overview'||host.busy())return;let r=workspace.getBoundingClientRect(),cy=r.top+r.height/2,cx=r.left+r.width/2;let best=-1,dist=Infinity,lo=0,hi=rows.length;while(lo<hi){let mid=(lo+hi)>>>1;if(rows[mid].node.getBoundingClientRect().bottom<r.top)lo=mid+1;else hi=mid}let visible=[];for(let k=lo;k<rows.length;k++){let row=rows[k];if(row.node.getBoundingClientRect().top>r.bottom)break;visible.push(...row.slots)}for(let {i,s}of visible){let x=s.getBoundingClientRect();if(x.bottom<r.top||x.top>r.bottom||x.right<r.left||x.left>r.right)continue;let dy=Math.max(x.top-cy,0,cy-x.bottom),dx=Math.max(x.left-cx,0,cx-x.right);let score=dy*dy+dx*dx;if(score===dist&&i===active)best=i;if(score<dist){dist=score;best=i}}if(best>=0&&best!==active)host.activate(best,{scroll:false,explicit:false})},Math.max(120,freeze-now+1))},{passive:true});
 let overviewWidth=workspace.clientWidth,resizeFrame=0;new ResizeObserver(()=>{let w=workspace.clientWidth;if(w===overviewWidth)return;overviewWidth=w;if(mode!=='overview'||active<0)return;cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>{if(mode==='overview'&&active>=0){const pg=active;sync(pg);jump(pg)}})}).observe(workspace);
 return {sync,refreshVisible,jump,setMode,setCover,get cover(){return cover},get mode(){return mode},get active(){return active}};
}

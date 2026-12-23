export function createPageView(host){
 const {workspace,paper,dimensions}=host;const revisions=new WeakMap();function paint(pg,p){let key=host.previewRevision?.(pg);if(key!=null&&p.hasChildNodes()&&revisions.get(p)===key)return;host.drawPreview(pg,p);if(key!=null)revisions.set(p,key);else revisions.delete(p)}function clear(p){host.clearPreview(p);revisions.delete(p)}
 let mode='single',stage=null,slots=[],previews=[],observer=null,signature='',active=-1,scrollTimer,freeze=0,userWheelUntil=0;
 const dispose=()=>{observer?.disconnect();observer=null;for(let p of previews)clear(p);previews=[];slots=[];stage?.remove();stage=null;signature=''};
 function build(next){
  const oldParent=paper.parentElement;
  if(oldParent!==workspace)workspace.append(paper);
  dispose();
  if(mode==='single'){paper.classList.remove('view-active-paper');return}
  stage=document.createElement('section');stage.className='page-view '+(mode==='facing'?'page-facing':'page-continuous');stage.setAttribute('aria-label',mode==='facing'?'맞쪽 보기':'여러 쪽 보기');workspace.append(stage);
  let row;
  for(let pg=0;pg<host.count();pg++){
   if(mode==='continuous'||pg%2===0){row=document.createElement('div');row.className='page-view-row';stage.append(row)}
   let slot=document.createElement('div'),preview=document.createElement('div'),label=document.createElement('span'),d=dimensions(pg);
   slot.className='page-view-slot';slot.dataset.page=pg;preview.className='paper page-preview';preview.dataset.page=pg;preview.style.width=d.w*host.scale()+'px';preview.style.height=d.h*host.scale()+'px';label.className='page-view-label';label.textContent=(pg+1)+'쪽';slot.append(preview,label);row.append(slot);slots.push(slot);previews.push(preview);
   preview.addEventListener('pointerdown',ev=>{if(host.isEditing()&&host.canActivate())ev.preventDefault()});preview.addEventListener('click',ev=>{if(!host.canActivate())return;const e=ev.target.closest('[data-index]');let i=e?Number(e.dataset.index):-1,offset=null;if(e&&e.classList.contains('text')){let r=document.caretRangeFromPoint?.(ev.clientX,ev.clientY);if(r&&e.contains(r.startContainer)&&r.startContainer.nodeType===3)offset=host.caretOffset(i,r.startContainer.textContent,r.startOffset)}host.activate(pg,{index:i,caret:offset,scroll:false,explicit:true})});
  }
  observer=new IntersectionObserver(entries=>{for(let b of entries){let p=Number(b.target.dataset.page),preview=previews[p];if(!preview||p===active)continue;if(b.isIntersecting){if(!preview.hasChildNodes())paint(p,preview)}else clear(preview)}},{root:workspace,rootMargin:'350px 350px 350px 350px'});for(let slot of slots)observer.observe(slot);
  signature=next;
 }
 function sync(pg){
  let d=Array.from({length:host.count()},(_,i)=>dimensions(i)),next=JSON.stringify([mode,host.scale(),d]);
  if(mode==='single'){if(stage||paper.parentElement!==workspace)build(next);active=pg;return}
  if(!stage||signature!==next)build(next);
  if(active!==pg){if(active>=0&&previews[active]){let old=previews[active];old.hidden=false;paint(active,old)}active=pg;}
  let target=slots[pg];if(target){paper.classList.add('view-active-paper');previews[pg].hidden=true;clear(previews[pg]);target.insertBefore(paper,target.lastChild)}
  for(let [i,s]of slots.entries())s.classList.toggle('active-view-page',i===pg);
 }
 function refreshVisible(){if(mode==='single')return;for(let [i,p]of previews.entries())if(i!==active&&!p.hidden&&p.hasChildNodes())paint(i,p)}
 function jump(pg,behavior='auto'){if(mode==='single')return;let slot=slots[pg];if(!slot)return;clearTimeout(scrollTimer);userWheelUntil=0;freeze=performance.now()+250;slot.scrollIntoView({block:'nearest',inline:'nearest',behavior});}
 function setMode(v,pg){if(!['single','continuous','facing'].includes(v))return;mode=v;active=-1;sync(pg);jump(pg)}
 workspace.addEventListener('wheel',()=>{userWheelUntil=performance.now()+500},{passive:true});
 workspace.addEventListener('scroll',()=>{let now=performance.now();if(mode==='single'||host.busy()||(now<freeze&&now>userWheelUntil))return;clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{if(mode==='single'||host.busy())return;let r=workspace.getBoundingClientRect(),cy=r.top+r.height/2,cx=r.left+r.width/2;let best=-1,dist=Infinity;for(let [i,s]of slots.entries()){let x=s.getBoundingClientRect();if(x.bottom<r.top||x.top>r.bottom||x.right<r.left||x.left>r.right)continue;let dy=Math.max(x.top-cy,0,cy-x.bottom),dx=Math.max(x.left-cx,0,cx-x.right);let score=dy*dy+dx*dx;if(score===dist&&i===active)best=i;if(score<dist){dist=score;best=i}}if(best>=0&&best!==active)host.activate(best,{scroll:false,explicit:false})},Math.max(120,freeze-now+1))},{passive:true});
 return {sync,refreshVisible,jump,setMode,get mode(){return mode},get active(){return active}};
}

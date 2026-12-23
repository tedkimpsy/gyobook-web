// Move actual controls instead of duplicating handlers or IDs.
export function mountRibbonOverflow(){
 for(const [index,row] of [...document.querySelectorAll('nav .ribbon-row')].entries()){
  const children=[...row.children], panel=document.createElement('div'), toggle=document.createElement('button');
  panel.className='ribbon-overflow-panel';panel.id='ribbon-overflow-'+index;panel.hidden=true;
  toggle.type='button';toggle.className='ribbon-more';toggle.textContent='더 보기 ⋯';toggle.setAttribute('aria-label',row.getAttribute('aria-label')+' 더 보기');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',panel.id);toggle.hidden=true;
  row.append(toggle);document.body.append(panel);let frame=0;
  const close=(focus=false)=>{panel.hidden=true;toggle.setAttribute('aria-expanded','false');if(focus&&!toggle.hidden)toggle.focus({preventScroll:true});};
  const place=()=>{const r=toggle.getBoundingClientRect();panel.style.top=Math.min(r.bottom+5,innerHeight-60)+'px';panel.style.right=Math.max(8,innerWidth-r.right)+'px';panel.style.maxHeight=Math.max(60,innerHeight-r.bottom-15)+'px';};
  const arrange=()=>{frame=0;const active=document.activeElement,wasOpen=!panel.hidden;for(const child of children)row.insertBefore(child,toggle);toggle.hidden=true;row.scrollLeft=0;
   const fits=()=>row.scrollWidth<=row.clientWidth+1;if(!fits()){
    toggle.hidden=false;for(const child of [...children].reverse()){
     if(fits())break;if(child.hidden||child.matches('.mode,input[type=file],#document-tools-actions'))continue;
     if(child.matches('.divider,.spacer')){child.dataset.ribbonSeparator='1';panel.prepend(child);continue}
     panel.prepend(child);
    }
   }
   if(toggle.hidden)close();else if(wasOpen){panel.hidden=false;place()}
   if(active?.isConnected&&(panel.contains(active)&&!panel.hidden||row.contains(active)))active.focus({preventScroll:true});
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(arrange)};
  toggle.addEventListener('click',()=>{if(!panel.hidden)return close();panel.hidden=false;toggle.setAttribute('aria-expanded','true');place();panel.querySelector('button:not([hidden]),select')?.focus({preventScroll:true})});
  panel.addEventListener('click',e=>{if(e.target.closest('button'))close()});
  document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!panel.contains(e.target)&&!toggle.contains(e.target))close()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.stopImmediatePropagation();close(true)}},true);
  new ResizeObserver(schedule).observe(row);let obs=new MutationObserver(schedule);for(const c of children)obs.observe(c,{attributes:true,attributeFilter:['hidden']});document.fonts?.ready.then(schedule);schedule();
 }
}

export function mountResponsivePanels(){
 const viewport=matchMedia('(max-width: 900px)'),main=document.querySelector('main'),pairs=[['mobile-pages','mobile-left'],['mobile-properties','mobile-right']].map(([a,b])=>[document.getElementById(a),document.getElementById(b)]);
 let current=null;function refresh(){for(let [btn,panel] of pairs){let visible=!viewport.matches||panel===current;panel.classList.toggle('drawer-open',viewport.matches&&visible);panel.inert=!visible;btn.setAttribute('aria-expanded',String(viewport.matches&&visible));}}
 function close(restore=false){let last=current;current=null;refresh();if(restore&&last)pairs.find(([,p])=>p===last)?.[0].focus({preventScroll:true});}
 for(let [btn,panel] of pairs){btn.onclick=()=>{current=current===panel?null:panel;refresh();if(current)panel.querySelector('button:not([hidden]),input')?.focus({preventScroll:true})};}
 document.getElementById('mobile-fit').onclick=()=>{close();document.getElementById('fit-width').click()};
 document.addEventListener('pointerdown',e=>{if(current&&!current.contains(e.target)&&!pairs.some(([b])=>b.contains(e.target)))close()});
 document.addEventListener('focusin',e=>{if(current&&!current.contains(e.target)&&!pairs.find(([,p])=>p===current)?.[0].contains(e.target))close()});
 document.addEventListener('keydown',e=>{if(current&&e.key==='Escape'){e.stopImmediatePropagation();close(true)}},true);
 viewport.addEventListener('change',()=>close());refresh();
}

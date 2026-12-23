export function mountPdfProof(host,{preparePdf,renderPage,edition,detailCrop=null,proofNoteText=null}) {
 const d=host.ownerDocument, e=(tag,text,parent)=>{let x=d.createElement(tag);if(text)x.textContent=text;if(parent)parent.append(x);return x};
 const root=e('section','',host);root.className='pdf-proof';const button=(s,p)=>{let x=e('button',s,p);x.type='button';return x};
 let open=button('300 DPI 출력 미리보기',root),panel=e('div','',root);panel.hidden=true;
 let top=e('div','',panel);top.className='proof-toolbar';let prev=button('이전 쪽',top),status=e('strong','',top),next=button('다음 쪽',top),fit=button('쪽 맞춤',top),full=button('원본 픽셀',top),close=button('닫기',top);
 let zoomDetail=detailCrop?button(detailCrop.label,top):null,showDetail=!!detailCrop,fullSrc=null;let meta=e('p','',panel);let proofNote=e('p',proofNoteText??'선택한 인쇄 조건으로 확인합니다. 비밀번호·복사·인쇄 제한은 실제 저장본에만 적용합니다.',panel);proofNote.className='proof-findings';let viewport=e('div','',panel);viewport.className='proof-viewport';let img=e('img','',viewport);img.alt='실제 PDF 출력 페이지';let findings=e('p','',panel);findings.className='proof-findings';
 let bytes=null,current=0,count=0,ctl=null,seq=0,hidden=[],fitFrame=0,fitObserver=null;
 function fitAvailable(){fitFrame=0;if(panel.hidden)return;const body=root.closest('#modal-body');if(!body)return;const contentBottom=body.getBoundingClientRect().bottom,top=viewport.getBoundingClientRect().top,remaining=contentBottom-top-Math.max(25,findings.getBoundingClientRect().height)-24;let h=Math.max(100,Math.floor(remaining));let value=h+'px';if(viewport.style.getPropertyValue('--proof-available-height')!==value)viewport.style.setProperty('--proof-available-height',value)}
 function scheduleFit(){if(!fitFrame)fitFrame=requestAnimationFrame(fitAvailable)}
 function beginFit(){const body=root.closest('#modal-body');if(body)body.scrollTop=0;fitObserver?.disconnect();fitObserver=new ResizeObserver(scheduleFit);if(body)fitObserver.observe(body);fitObserver.observe(top);fitObserver.observe(findings);window.addEventListener('resize',scheduleFit);scheduleFit()}
 function stopFit(){fitObserver?.disconnect();fitObserver=null;window.removeEventListener('resize',scheduleFit);if(fitFrame)cancelAnimationFrame(fitFrame);fitFrame=0;viewport.style.removeProperty('--proof-available-height')}
const busy=v=>{prev.disabled=v||current===0;next.disabled=v||current>=count-1;open.disabled=v};
 const stop=(restoreFocus=false)=>{stopFit();++seq;ctl?.abort();ctl=null;bytes=null;fullSrc=null;showDetail=!!detailCrop;count=0;current=0;img.removeAttribute('src');panel.hidden=true;open.hidden=false;for(let [n,v] of hidden)n.hidden=v;hidden=[];busy(false);if(restoreFocus&&open.isConnected)open.focus({preventScroll:true})};
 function setZoom(detail){
 showDetail=!!detail;if(!zoomDetail)return;
 zoomDetail.setAttribute('aria-pressed',String(showDetail));if(!fullSrc)return;
 if(!showDetail){img.src=fullSrc;return}
 const src=fullSrc,original=d.createElement('img');original.onload=()=>{
 if(src!==fullSrc||!showDetail)return;const [x,y,w,h]=detailCrop.mm.map(v=>Math.round(v*300/25.4)),cw=Math.min(w,original.naturalWidth-x),ch=Math.min(h,original.naturalHeight-y);
 if(cw<=0||ch<=0){img.src=src;return}
 const c=d.createElement('canvas');c.width=cw;c.height=ch;c.getContext('2d').drawImage(original,x,y,cw,ch,0,0,cw,ch);img.src=c.toDataURL('image/png');
 };original.src=src;
 }
 function display(r){count=r.count;status.textContent=(r.page+1)+' / '+r.count;let mm=a=>((a[2]-a[0])*25.4/72).toFixed(1)+' × '+((a[3]-a[1])*25.4/72).toFixed(1)+' mm';meta.textContent='용지 '+mm(r.mediaPt)+' · 재단 '+mm(r.trimPt)+' · 300 DPI ('+r.pixels.join(' × ')+')';fullSrc='data:image/png;base64,'+r.png;if(zoomDetail)setZoom(showDetail);else img.src=fullSrc;if(r.report)findings.textContent='300 PPI 미만 이미지 '+r.report.low_resolution_image_count+'개 · 내장 여부 확인 필요 글꼴 '+r.report.unembedded_font_count+'개';scheduleFit();}
 async function load(n,newJob=false){const id=++seq;ctl?.abort();ctl=new AbortController();const signal=ctl.signal;panel.hidden=false;if(newJob){hidden=[...host.children].filter(n=>n!==root).map(n=>[n,n.hidden]);for(let [n] of hidden)n.hidden=true;open.hidden=true;beginFit();close.focus({preventScroll:true});}status.textContent='PDF 확인 중…';busy(true);try{if(newJob){bytes=await preparePdf(signal);if(signal.aborted)return;current=0}let result=await renderPage(bytes,n,newJob,signal);if(id!==seq)return;current=n;display(result)}catch(err){if(id===seq){status.textContent=err.name==='AbortError'?'취소됨':err.message;img.removeAttribute('src')}}finally{if(id===seq)busy(false)}}
 open.onclick=()=>load(0,true);prev.onclick=()=>load(current-1);next.onclick=()=>load(current+1);if(zoomDetail)zoomDetail.onclick=()=>{viewport.classList.remove('pixel-size');setZoom(true)};fit.onclick=()=>{setZoom(false);viewport.classList.remove('pixel-size');viewport.scrollTop=viewport.scrollLeft=0;scheduleFit()};full.onclick=()=>{setZoom(false);viewport.classList.add('pixel-size')};close.onclick=()=>stop(true);
 return {dispose:()=>stop(false)};
}

export function mountPdfProof(host,{preparePdf,renderPage,edition}) {
 const d=host.ownerDocument, e=(tag,text,parent)=>{let x=d.createElement(tag);if(text)x.textContent=text;if(parent)parent.append(x);return x};
 const root=e('section','',host);root.className='pdf-proof';const button=(s,p)=>{let x=e('button',s,p);x.type='button';return x};
 let open=button('300 DPI 출력 미리보기',root),panel=e('div','',root);panel.hidden=true;
 let top=e('div','',panel);top.className='proof-toolbar';let prev=button('이전 쪽',top),status=e('strong','',top),next=button('다음 쪽',top),fit=button('쪽 맞춤',top),full=button('원본 픽셀',top),close=button('닫기',top);
 let meta=e('p','',panel),viewport=e('div','',panel);viewport.className='proof-viewport';let img=e('img','',viewport);img.alt='실제 PDF 출력 페이지';let findings=e('p','',panel);findings.className='proof-findings';
 let bytes=null,current=0,count=0,ctl=null,seq=0,hidden=[];const busy=v=>{prev.disabled=v||current===0;next.disabled=v||current>=count-1;open.disabled=v};
 const stop=()=>{++seq;ctl?.abort();ctl=null;bytes=null;count=0;current=0;img.removeAttribute('src');panel.hidden=true;open.hidden=false;for(let [n,v] of hidden)n.hidden=v;hidden=[];busy(false)};
 function display(r){count=r.count;status.textContent=(r.page+1)+' / '+r.count;let mm=a=>((a[2]-a[0])*25.4/72).toFixed(1)+' × '+((a[3]-a[1])*25.4/72).toFixed(1)+' mm';meta.textContent='용지 '+mm(r.mediaPt)+' · 재단 '+mm(r.trimPt)+' · 300 DPI ('+r.pixels.join(' × ')+')';img.src='data:image/png;base64,'+r.png;if(r.report)findings.textContent='300 PPI 미만 이미지 '+r.report.low_resolution_image_count+'개 · 내장 여부 확인 필요 글꼴 '+r.report.unembedded_font_count+'개';}
 async function load(n,newJob=false){const id=++seq;ctl?.abort();ctl=new AbortController();const signal=ctl.signal;panel.hidden=false;if(newJob){hidden=[...host.children].filter(n=>n!==root).map(n=>[n,n.hidden]);for(let [n] of hidden)n.hidden=true;open.hidden=true;}status.textContent='PDF 확인 중…';busy(true);try{if(newJob){bytes=await preparePdf(signal);if(signal.aborted)return;current=0}let result=await renderPage(bytes,n,newJob,signal);if(id!==seq)return;current=n;display(result)}catch(err){if(id===seq){status.textContent=err.name==='AbortError'?'취소됨':err.message;img.removeAttribute('src')}}finally{if(id===seq)busy(false)}}
 open.onclick=()=>load(0,true);prev.onclick=()=>load(current-1);next.onclick=()=>load(current+1);fit.onclick=()=>viewport.classList.remove('pixel-size');full.onclick=()=>viewport.classList.add('pixel-size');close.onclick=stop;
 return {dispose:stop};
}

// Chromium SVG user-coordinate glyph grid. Resolve existing shaped text to the
// same output baseline/start that Chromium serializes into PDF, without altering
// the source engine layout, chart data, font, kerning or relative glyph positions.
// Bidirectional/complex cases which cannot preserve one uniform translation stay
// at their original source anchor. Screen and print call this same function.
export function resolveChartGlyphPlan(svg){
 const totals={resolved:0,reverted:0,chars:0,maxShift:0},floor=v=>Math.floor(v*64)/64;
 for(const n of svg.querySelectorAll('text')){
  if(n.dataset.gyoGlyphPlan)continue;
  let old=[n.getAttribute('x'),n.getAttribute('y'),n.getAttribute('text-anchor')],count=n.getNumberOfChars();
  if(!count||count>4096||!old.every(v=>v!==null)){n.dataset.gyoGlyphPlan='source';totals.reverted++;continue}
  let take=()=>Array.from({length:count},(_,i)=>{let a=n.getStartPositionOfChar(i),b=n.getEndPositionOfChar(i);return[a.x,a.y,b.x,b.y,n.getRotationOfChar(i)]});
  const restore=()=>{n.setAttribute('x',old[0]);n.setAttribute('y',old[1]);n.setAttribute('text-anchor',old[2]);n.dataset.gyoGlyphPlan='source';totals.reverted++};
  try{
   let a=take();if(!a.every(v=>v.every(Number.isFinite))){restore();continue}
   // Visual left edge, not logical first glyph (RTL/bidi logical order may run rightward).
   let x=floor(Math.min(...a.flatMap(v=>[v[0],v[2]]))),y=floor(+old[1]);n.setAttribute('x',x);n.setAttribute('y',y);n.setAttribute('text-anchor','start');
   let b=take(),dx=b[0][0]-a[0][0],dy=b[0][1]-a[0][1];
   let ok=Math.abs(dx)<=1/64+.00003&&Math.abs(dy)<=1/64+.00003&&a.every((v,i)=>Math.abs(b[i][0]-v[0]-dx)<.00003&&Math.abs(b[i][1]-v[1]-dy)<.00003&&Math.abs(b[i][2]-v[2]-dx)<.00003&&Math.abs(b[i][3]-v[3]-dy)<.00003&&b[i][4]===v[4]);
   if(!ok){restore();continue}
   n.dataset.gyoGlyphPlan='resolved';n.dataset.gyoSourceX=old[0];n.dataset.gyoSourceY=old[1];n.dataset.gyoSourceAnchor=old[2];totals.resolved++;totals.chars+=count;totals.maxShift=Math.max(totals.maxShift,Math.hypot(dx,dy));
  }catch{restore()}
 }
 return totals;
}
export function chartGlyphPrintScript(){
 return "<script>const resolveChartGlyphPlan="+resolveChartGlyphPlan.toString()+";window.__gyoChartGlyphReady=Promise.all([document.fonts.load('400 12px GyoChartPretendard'),document.fonts.load('700 12px GyoChartPretendard')]).then(()=>document.fonts.ready).then(()=>{for(const svg of document.querySelectorAll('svg[data-gyo-chart-glyph]')){resolveChartGlyphPlan(svg);svg.dataset.gyoChartGlyph='ready'}return true});</script>";
}

// The source chart viewBox is already physical millimetres. Use a unit CSS
// viewport plus the exact source affine, retaining the original viewBox clip.
export function chartPhysicalViewport(viewBox,scale){let v=String(viewBox??'').trim().split(/[ ,]+/).map(Number);if(v.length!==4||v[0]!==0||v[1]!==0||!v.every(Number.isFinite)||!(v[2]>0&&v[3]>0&&scale>0))return null;return 'position:absolute;left:0;top:0;width:1px;height:1px;transform-origin:0 0;transform:scale('+(v[2]*scale)+','+(v[3]*scale)+')'}
export function chartPhysicalMarkup(svg,scale){let m=String(svg).match(/<svg\b[^>]*\bviewBox="([^"]+)"/),style=m&&chartPhysicalViewport(m[1],scale);return style?svg.replace('<svg ','<svg preserveAspectRatio="none" style="'+style+'" '):svg}

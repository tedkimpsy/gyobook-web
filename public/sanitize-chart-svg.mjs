// Only built-in chart_cli SVG grammar. Do not use for arbitrary imported SVG.
const common=new Set(['fill','stroke','stroke-width','stroke-linejoin','stroke-linecap','stroke-dasharray']);
const attrs={svg:new Set(['xmlns','width','height','viewBox']),defs:new Set(),pattern:new Set(['id','width','height','patternUnits']),path:new Set(['d',...common]),circle:new Set(['cx','cy','r',...common]),rect:new Set(['x','y','width','height',...common]),ellipse:new Set(['cx','cy','rx','ry',...common]),line:new Set(['x1','x2','y1','y2',...common]),text:new Set(['x','y','text-anchor','font-family','font-size','font-weight','fill'])};
const numeric=/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
const numericList=/^[-+.\deE\s]+$/;
const color=/^(?:none|#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}))$/;
const fixedFonts='Pretendard, Pretendard Variable, Noto Sans CJK KR, sans-serif';
const validText=s=>!/[<>]/.test(s)&&!/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(s)&&!/&(?!(?:amp|lt|gt|quot);)/.test(s);
const number=s=>numeric.test(s)&&Number.isFinite(+s)&&Math.abs(+s)<=1e6;
const shape=['path','circle','rect','ellipse','line','text'];
export function sanitizeChartSvg(svg,namespace){
 if(typeof svg!=='string'||svg.length>16*1024*1024||!/^gyochart-[a-zA-Z0-9_-]{1,80}$/.test(namespace))throw Error('Chart SVG size/namespace');
 const stack=[],ids=new Set(),refs=new Set();let out='',p=0,root=false,closed=false;
 const fail=()=>{throw Error('Unexpected built-in chart SVG grammar')};
 const token=/<\/?[a-zA-Z]+(?:\s+[a-zA-Z][a-zA-Z0-9-]*="[^"<>]*")*\s*\/?>/gy;
 while(p<svg.length){
  if(svg[p]!=='<'){let n=svg.indexOf('<',p);if(n<0)n=svg.length;let t=svg.slice(p,n);if(stack.at(-1)!=='text'||!validText(t))fail();out+=t;p=n;continue}
  token.lastIndex=p;let m=token.exec(svg);if(!m)fail();p=token.lastIndex;
  let tag=m[0],closing=tag.startsWith('</'),self=tag.endsWith('/>'),name=tag.match(/^<\/?([A-Za-z]+)/)?.[1];if(!attrs[name])fail();
  if(closing){if(self||tag!==`</${name}>`||stack.pop()!==name)fail();out+=tag;if(name==='svg')closed=true;continue}
  if(closed)fail();let parent=stack.at(-1);if(!root){if(name!=='svg'||self||parent)fail();root=true}else if(!((parent==='svg'&&(name==='defs'||shape.includes(name)))||(parent==='defs'&&name==='pattern')||(parent==='pattern'&&['path','circle'].includes(name))))fail();
  if((name==='svg'||name==='defs'||name==='pattern'||name==='text')&&self)fail();if(shape.includes(name)&&name!=='text'&&!self)fail();
  let seen=new Set(),values={},match,ar=/\s+([A-Za-z][A-Za-z0-9-]*)="([^"<>]*)"/g;
  while((match=ar.exec(tag))){let k=match[1],v=match[2];if(!attrs[name].has(k)||seen.has(k))fail();seen.add(k);
   if(k==='xmlns'){if(v!=='http://www.w3.org/2000/svg')fail()}
   else if(k==='viewBox'){if(!numericList.test(v)||v.trim().split(/\s+/).length!==4||!v.trim().split(/\s+/).every(number))fail()}
   else if(k==='width'||k==='height'){if(name==='svg'){if(!v.endsWith('mm')||!number(v.slice(0,-2))||+v.slice(0,-2)<=0)fail()}else if(!number(v)||+v<0)fail()}
   else if(k==='id'){if(!/^(diag|rev|dots)$/.test(v)||ids.has(v))fail();ids.add(v);v=namespace+'-'+v}
   else if(k==='fill'||k==='stroke'){let r=/^url\(#(diag|rev|dots)\)$/.exec(v);if(r){if(k!=='fill')fail();refs.add(r[1]);v=`url(#${namespace}-${r[1]})`}else if(!color.test(v))fail()}
   else if(k==='d'){if(!/^[MLCZmlcz0-9eE+.\-\s]+$/.test(v)||v.length>8*1024*1024)fail()}
   else if(k==='patternUnits'){if(v!=='userSpaceOnUse')fail()}
   else if(k==='stroke-linejoin'||k==='stroke-linecap'){if(v!=='round')fail()}
   else if(k==='stroke-dasharray'){if(!numericList.test(v)||!v.trim().split(/\s+/).every(number))fail()}
   else if(k==='text-anchor'){if(!['start','middle','end'].includes(v))fail()}
   else if(k==='font-family'){if(v!==fixedFonts)fail();v='GyoChartPretendard, Pretendard, Noto Sans CJK KR, sans-serif'}
   else if(k==='font-weight'){if(!['400','700'].includes(v))fail()}
   else if(!number(v))fail();values[k]=v;
  }
  if(name==='svg'&&['xmlns','width','height','viewBox'].some(k=>!seen.has(k)))fail();if(name==='pattern'&&['id','width','height','patternUnits'].some(k=>!seen.has(k)))fail();if(name==='text'&&['x','y','text-anchor','font-family','font-size','font-weight','fill'].some(k=>!seen.has(k)))fail();
  out+='<'+name+Object.entries(values).map(([k,v])=>` ${k}="${v}"`).join('')+(self?'/>':'>');if(!self)stack.push(name);
 }
 if(!root||!closed||stack.length||[...refs].some(k=>!ids.has(k)))fail();return out;
}

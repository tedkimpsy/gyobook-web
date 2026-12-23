export const accents=[0x3674a7,0x288477,0xb66b3c,0x7e61a6,0x60804f,0xb15970], ink=0x183d3c;
const clamp=(v,l,h)=>Math.min(h,Math.max(l,v)),round=Math.round;
const hex=c=>c.toString(16).padStart(6,'0').toUpperCase();
function mix(a,b,f){let c=0;for(let d=0;d<3;d++){const q=8*d;c|=round(((a>>q)&255)*(1-f)+((b>>q)&255)*f)<<q;}return c;}
function lux(c){return [.0722,.7152,.2126].reduce((s,w,i)=>{const v=((c>>(i*8))&255)/255;return s+w*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);},0);}
function tinted(c,bg){while((lux(bg)+.05)/(lux(c)+.05)<4.7&&c>0)c=mix(c,0,.18);return c;}
export function validate(rows){if(!Array.isArray(rows)||rows.length<1||rows.length>65)throw Error('중심 주제 포함 1–65개');let prior=-1;
 rows.forEach((r,i)=>{if(!Number.isInteger(r.depth)||r.depth<0||r.depth>3||r.depth>prior+1||(!i&&r.depth)||(i&&!r.depth)||typeof r.name!=='string'||!r.name.trim()||r.name.length>60||!Number.isInteger(r.color)||r.color<-1||r.color>0xffffff||typeof r.face!=='string')throw Error('항목 '+(i+1)+'의 이름, 단계 또는 색상을 확인하세요.');prior=r.depth;});return rows;}
export function fromOutline(text){if(text.length>12000)throw Error('입력 분량 초과');const rows=[];for(const line of text.split(/\r?\n/)){if(!line.trim())continue;const prefix=line.match(/^[ \t]*/)[0];const pad=prefix.replaceAll('\t','  ').length;if(pad%2)throw Error('들여쓰기 두 칸 또는 탭 한 칸');rows.push({depth:pad/2,name:line.trim().replace(/[\x00-\x1f]/g,' '),color:-1,face:''});}return validate(rows);}
export function toOutline(rows){return validate(rows).map(r=>'  '.repeat(r.depth)+r.name).join('\n');}
export function decodeGroup(parts){const map=new Map();for(const p of parts){if(p.kind!==0||!p.data?.startsWith('mind:1:'))continue;const m=p.data.match(/^mind:1:([0-3])(?::([0-9a-f]{6}))?$/i);if(!m||map.has(p.idx)||!Number.isInteger(p.idx)||p.idx<0||p.idx>64)throw Error('invalid mindmap metadata');map.set(p.idx,{name:p.text,depth:+m[1],color:m[2]?parseInt(m[2],16):-1,face:p.face??''});}
 const a=[];for(let i=0;i<map.size;i++){if(!map.has(i))throw Error('incomplete group');a.push(map.get(i));}return validate(a);}
export function tail(rows,i){if(i<0||i>=rows.length)throw Error('invalid node');let j=i+1;while(j<rows.length&&rows[j].depth>rows[i].depth)j++;return j;}
export function parents(rows){validate(rows);let stack=[],p=[];for(let i=0;i<rows.length;i++){p.push(rows[i].depth?stack[rows[i].depth-1]:-1);stack[rows[i].depth]=i;}return p;}
export function addChild(rows,i,name){const at=tail(rows,i),r={name,depth:rows[i].depth+1,color:-1,face:''};return validate([...rows.slice(0,at),r,...rows.slice(at)]);}
export function addPeer(rows,i,name){if(i===0)throw Error('중심 주제의 형제 가지는 만들 수 없습니다.');const at=tail(rows,i);return validate([...rows.slice(0,at),{name,depth:rows[i].depth,color:-1,face:''},...rows.slice(at)]);}
export function removeBranch(rows,i){if(i<=0)throw Error('중심 주제는 지울 수 없습니다.');return validate([...rows.slice(0,i),...rows.slice(tail(rows,i))]);}
export function reparent(rows,i,parent){const e=tail(rows,i),q=tail(rows,parent),p=parents(rows);if(i<=0||parent<0||parent>=rows.length||parent>=i&&parent<e||p[i]===parent)throw Error('순환 또는 동일 상위 가지');const d=rows[parent].depth+1-rows[i].depth,branch=rows.slice(i,e).map(r=>({...r,depth:r.depth+d})),rest=[...rows.slice(0,i),...rows.slice(e)],at=q>=e?q-(e-i):q;return validate([...rest.slice(0,at),...branch,...rest.slice(at)]);}
export function updateNode(rows,i,values){if(i<0||i>=rows.length)throw Error('invalid node');return validate(rows.map((r,j)=>j===i?{...r,...values,depth:r.depth}:r));}
export function patchTSV(rows){const u=s=>Array.from(new TextEncoder().encode(s),n=>n.toString(16).padStart(2,'0')).join('');return validate(rows).map(r=>[r.depth,r.color,u(r.face),u(r.name)].join('\t')).join('\n')+'\n';}
function cardPath(n,i){const r=i===0?3.4:n.depth===1?2.9:2.45,rx=clamp(round(r*1000/n.w),20,485),ry=clamp(round(r*1000/n.h),20,485),zx=round(rx*.448),zy=round(ry*.448);
 return ['M',rx,0,'L',1000-rx,0,'C',1000-zx,0,1000,zy,1000,ry,'L',1000,1000-ry,'C',1000,1000-zy,1000-zx,1000,1000-rx,1000,'L',rx,1000,'C',zx,1000,0,1000-zy,0,1000-ry,'L',0,ry,'C',0,zy,zx,0,rx,0,'Z'].join(' ');}
export function layout(rows,w,maxH,measure){
 validate(rows);if(!Number.isFinite(w+maxH)||w<56||maxH<14||typeof measure!=='function')throw Error('너비 또는 측정 함수 확인');
 const par=parents(rows),n=rows.map((r,i)=>({...r,parent:par[i],kids:[],x:0,y:0,w:0,h:0,mass:0,side:0,resolved:ink}));
 for(let i=1;i<n.length;i++)n[par[i]].kids.push(i);const levels=Math.max(...rows.map(r=>r.depth));
 let sides=n[0].kids.length>1?2:1;if(w<(levels*22+14)*2)sides=1;
 let center=clamp(w*.218,24,41);if(levels===3&&sides===2)center=Math.min(center,w-2*levels*22);
 let dx=levels?(w-center)/levels/sides:0;if(levels&&dx<17.3)throw Error('너비 부족');dx=Math.min(dx,65);
 const bridge=clamp(dx*.235,4,10.2),width=levels?center+levels*sides*dx:w,mid=sides===1&&levels?center/2:width/2;
 for(const v of n){const d=v.depth;v.w=d?dx-bridge:center;const pad=d===0?2.55:d===1?1.78:1.43;
 v.labelW=v.w-2*pad;v.bold=d<=1?1:0;v.pt=d?(d===1?(v.w<20?10.1:11.6):(v.w<19.5?9.15:10.5)):(w<112?11.8:14.1);v.step=1.35;
 v.labelH=measure({name:v.name,w:v.labelW,pt:v.pt,bold:v.bold,step:v.step,face:v.face})+.42;
 if(!Number.isFinite(v.labelH)||v.labelH<=0)throw Error('텍스트 높이 측정 오류');v.h=Math.max(d===0?15.5:d===1?12:9.5,v.labelH+(d===0?5.4:d===1?4.8:3.8));}
 n[0].resolved=n[0].color>=0?n[0].color:ink;
 const style=(i,side,base)=>{const v=n[i];v.side=side;v.resolved=v.color<0?base:v.color;for(const k of v.kids)style(k,side,v.resolved);};
 const arrange=(i,m,g)=>{const v=n[i];v.y=m;let required=-g;for(const k of v.kids)required+=n[k].mass+g;let y=m-required/2;for(const k of v.kids){arrange(k,y+n[k].mass/2,g);y+=n[k].mass+g;}};
 let height=0;
 for(const spacing of [3.65,1.15]){for(let i=n.length-1;i>=1;i--){let total=-spacing;for(const k of n[i].kids)total+=n[k].mass+spacing;n[i].mass=Math.max(n[i].h,total);}
 const sum=[0,0];let ordinal=0;for(const i of n[0].kids){const col=sides===1?1:sum[0]<=sum[1]?0:1;style(i,col?1:-1,accents[ordinal++%6]);sum[col]+=(sum[col]?spacing+4:0)+n[i].mass;}
 height=Math.max(sum[0],sum[1],n[0].h)+4;if(height>maxH+.01)continue;n[0].x=mid;n[0].y=height/2;const tops=sum.map(s=>(height-s)/2);for(const i of n[0].kids){const col=n[i].side===1?1:0;arrange(i,tops[col]+n[i].mass/2,spacing);tops[col]+=n[i].mass+spacing+4;}break;}
 if(height>maxH+.01)throw Error('높이 부족');
 const parts=[];const put=(i,kind,x,y,w,h,fg,bg=-1,extra={})=>{parts.push({idx:i,kind,x,y,w,h,fg,bg,data:'mind:1:'+n[i].depth,pt:11.5,step:1.55,stroke:.55,bold:0,align:0,text:'',face:'',...extra});};
 for(let i=1;i<n.length;i++){const v=n[i],p=n[v.parent];v.x=mid+v.side*(center*.5+(v.depth-1)*dx+bridge+v.w*.5);let x1=p.x+v.side*(p.w*.5-.48),x2=v.x-v.side*(v.w*.5-.48),y1=p.y,y2=v.y;let c=mix(v.resolved,0xffffff,v.depth===1?.17:.34);if(lux(c)>.72)c=mix(c,0x50615c,.38);const h=Math.max(.22,Math.abs(y2-y1)),w=Math.abs(x2-x1);if(w<.05)continue;const left=Math.min(x1,x2),top=Math.min(y1,y2);if(x1>x2)[y1,y2]=[y2,y1];const a=Math.abs(y1-y2)<.22?0:y1>y2?1000:0,b=Math.abs(y1-y2)<.22?0:1000-a;put(i,8,left,top,w,h,c,-1,{stroke:v.depth===1?1.44:1.06,text:'M 0 '+a+' C 500 '+a+' 470 '+b+' 1000 '+b});}
 for(let i=0;i<n.length;i++){const v=n[i],d=v.depth,c=v.resolved,bg=i?mix(c,0xffffff,d===1?.84:.93):c,x=v.x-v.w*.5,y=v.y-v.h*.5;put(i,8,x,y,v.w,v.h,i?mix(c,0xa2aeaa,d===1?.39:.68):-1,bg,{stroke:.76,text:cardPath(v,i),...(i===0?{data:'mind:1:0:'+width.toFixed(6)+':'+x.toFixed(6)}:{})});put(i,0,v.x-v.labelW*.5,v.y-v.labelH*.5,v.labelW,v.labelH,i?tinted(c,bg):lux(bg)>.179?0x141b1a:0xffffff,-1,{pt:v.pt,bold:v.bold,step:1.35,align:1,text:v.name,face:v.face,data:'mind:1:'+d+(v.color>=0?':'+hex(v.color):'')});}
 return {nodes:n,parts,width,height};
}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function previewSVG(scene,wrapLines){
 if(typeof wrapLines!=='function')throw Error('preview requires host line wrapping');
 const color=c=>c<0?'none':'#'+hex(c);
 let out='<svg xmlns="http://www.w3.org/2000/svg" xml:space="preserve" viewBox="0 0 '+scene.width+' '+scene.height+'" style="background:white">';
 for(const p of scene.parts){
  if(p.kind===8){let i=0;const path=p.text.split(' ').map(t=>/^[A-Z]$/.test(t)?(i=0,t):String(i++%2?p.y+Number(t)*p.h/1000:p.x+Number(t)*p.w/1000)).join(' ');out+='<path d="'+esc(path)+'" fill="'+color(p.bg)+'" stroke="'+color(p.fg)+'" stroke-width="'+p.stroke*25.4/72+'"/>';continue;}
  if(p.kind!==0)continue;
  const lines=wrapLines({name:p.text,w:p.w,pt:p.pt,bold:p.bold,step:p.step,face:p.face});if(!Array.isArray(lines)||!lines.length)continue;
  const em=p.pt*25.4/72;const baseline0=p.y+p.h/2+em*.30-(lines.length-1)*em*p.step/2;
  for(let i=0;i<lines.length;i++)out+='<text x="'+(p.x+p.w/2)+'" y="'+(baseline0+i*em*p.step)+'" text-anchor="middle" font-family="'+esc(p.face||'Pretendard')+'" font-weight="'+(p.bold?700:400)+'" fill="'+color(p.fg)+'" font-size="'+em+'" style="white-space:pre">'+esc(lines[i])+'</text>';
 }
 return out+'</svg>';
}

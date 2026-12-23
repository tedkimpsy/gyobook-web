// Native R54.5 ChartTheme storage/paint contract. Source data and geometry stay unchanged.
const owners=[2,4,11,9,9,4,9,52,4,3],prefix='\ufdd0GYOMODE:1:',end='\ufdd1';
const eligible=n=>Number.isInteger(n)&&n>=24&&n<=33;
const owner=e=>eligible(e.type)&&e.idx===owners[e.type-24]&&e.kind>0&&e.kind!==5;
const peer=(e,parts,i)=>parts.find(p=>p.idx===i&&p.page===e.page&&p.group===e.group&&p.type===e.type);
const tone=c=>c<0?-1:Math.floor((30*((c>>16)&255)+59*((c>>8)&255)+11*(c&255)+50)/100);
const gray=c=>c<0?-1:tone(c)*0x010101;
const one=(i,list)=>list.includes(i);
const heat=s=>['미집계','—','-'].includes(s)?-1:/^[0-8]$/.test(s)?+s:-2;
const level=v=>v<0?0xf6f6f6:[255,235,216,196,174,147,108,80,54][Math.min(8,v)]*0x010101;
export function legacyThemeTarget(doc,index){
 const e=doc?.items?.[index];if(!e?.group||!eligible(e.type))return null;
 const indices=doc.items.map((p,i)=>p.page===e.page&&p.group===e.group&&p.type===e.type?i:-1).filter(i=>i>=0);
 const parts=indices.map(i=>doc.items[i]),oi=indices.filter(i=>owner(doc.items[i]));if(oi.length!==1||parts.some(p=>p.idx<0))return null;
 let mode=0,raw=doc.items[oi[0]].data||'',at=raw.lastIndexOf(prefix);
 if(parts.some(p=>p!==doc.items[oi[0]]&&String(p.data||'').includes(prefix)))throw Error('원본 차트 색상 태그 위치가 올바르지 않습니다.');
 if(at>=0){let v=raw.slice(at+prefix.length);if(!['1'+end,'2'+end].includes(v)||raw.indexOf(prefix)!==at)throw Error('원본 차트 색상 태그가 올바르지 않습니다.');mode=Number(v[0]);}
 return{indices,ownerIndex:oi[0],parts,mode,authoredData:at<0?raw:raw.slice(0,at)};
}
export function applyLegacyTheme(doc,index,mode){
 let group=legacyThemeTarget(doc,index);if(!group||![0,1,2].includes(mode))throw Error('원본 차트 색상 설정을 선택하세요.');
 const e=doc.items[group.ownerIndex];e.data=group.authoredData+(mode===0?'':prefix+mode+end);
 return group;
}
export function legacyChartPaint(doc,index,groups=null){
 let e=doc.items[index],m;
 if(!e?.group||!eligible(e.type))return{base:e,decorations:[]};
 m=groups?.get(e.page+':'+e.group+':'+e.type)??legacyThemeTarget(doc,index);if(!m)return{base:e,decorations:[]};
 if(m.mode!==2)return{base:e,decorations:[]};
 const a={...e,fg:gray(e.fg),bg:gray(e.bg)},i=e.idx,n=e.type,parts=m.parts,fg=0x202020,sub=0x595959,edge=0x737373,silver=0xcecece;
 let hatch=0,reducedY=0.;
 if(!a.kind){
  a.fg=a.fg<0?-1:tone(a.fg)>=230?0xfefefe:Math.min(a.fg,0x464646);
  if(n===31&&i>=8&&i<=49&&(i-8)%11<9&&(i-8)%11%2===0)a.fg=heat(e.text)>=6?0xffffff:fg;
  if(n===32&&i>=9&&i<=29&&(i-9)%8<6&&(i-9)%8%2===0){let seg=peer(e,parts,i-1),over=seg&&a.y<seg.y+seg.h-.05&&a.y+a.h>seg.y+.05,series=Math.floor((i-9)%8/2);a.fg=over&&series===0?0xffffff:fg}
  return{base:a,decorations:[]};
 }
 const mark=(hollow,square=false)=>{a.kind=square?1:2;a.fg=fg;a.bg=hollow?0xffffff:fg;a.stroke=Math.max(a.stroke,.40)};
 const fill=(bg,stroke=0x737373)=>{a.fg=stroke;a.bg=bg};
 const grid=(ink=0xcecece)=>{a.fg=ink;a.bg=-1};
 switch(n){
 case 24:
  if(a.kind===1){let s=one(i,[10,15,20,25]);fill(s?0xf8f8f8:0x383838,s?edge:0x383838);if(s)hatch=1}
  else if(a.kind===3)grid(i===0?sub:silver);break;
 case 25:
  if(a.kind===2&&one(i,[0,2,16,17,21,22,25,26,30,31,35,36,40,41]))mark(one(i,[0,16,21,25,30,35,40]));
  else if(a.kind===3)grid(one(i,[15,20,29,34,39,44])?edge:i===4?sub:silver);break;
 case 26:
  if(a.kind===2&&i>=14&&i<=29)mark(i===14&&tone(e.bg)>=224);
  else if(a.kind===3)grid(i>=16&&i<=28&&(i-16)%3===0?fg:one(i,[1,13])?sub:silver);break;
 case 27:
  if(a.kind===1&&i>=12&&i<=24&&i%2===0){let peak=0;for(let j=12;j<=24;j+=2){let x=peer(e,parts,j);if(x)peak=Math.max(peak,x.h)}let mx=peak>.04&&Math.abs(a.h-peak)<.02;fill(mx?0x454545:0xbcbcbc,mx?0x454545:0x777777)}
  else if(a.kind===3)grid(one(i,[1,11])?sub:silver);break;
 case 28:
  if(a.kind===2&&i>=18&&i<=29)mark(false);else if(a.kind===3)grid(one(i,[1,11])?sub:silver);break;
 case 29:
  if(a.kind===1&&i>=16&&(i-16)%15===0)fill(0xd5d5d5,fg);else if(a.kind===2&&i>=18)mark(false);else if(a.kind===3)grid(i<=10?silver:i>=17&&(i-17)%15===0?fg:sub);break;
 case 30:
  if(a.kind===2&&i>=17&&(i-17)%6===0)mark(false);else if(a.kind===3){grid(i<13&&i!==7?silver:i===7?edge:fg);if(i===7)a.align|=4}break;
 case 31:
  if(a.kind===1&&i>=7&&i<=49&&(i-7)%11<9&&(i-7)%11%2===0){let x=peer(e,parts,i+1),v=x?heat(x.text):-2;if(v>=-1)fill(level(v),v<0?edge:v===0?silver:level(v));if(v===-1)hatch=2}
  else if(a.kind===1&&i>=51&&i<=59){let v=i-51;fill(level(v),v===0?silver:level(v))}break;
 case 32:
  if(a.kind===1&&(one(i,[0,2,4])||i>=8&&i<=28&&(i-8)%8<6&&(i-8)%8%2===0)){let legend=i<6,series=legend?i/2:Math.floor((i-8)%8/2);fill([0x363636,0xb2b2b2,0xf5f5f5][series],legend?0x565656:0xffffff);if(series===2){hatch=1;let t=legend?null:peer(e,parts,i+1);if(t&&t.y<a.y+a.h-.15&&t.y+t.h>a.y+.15)reducedY=a.y+Math.max(0,Math.min(a.h*.4,t.y-a.y-.28))}}
  break;
 case 33:{let panel=Math.floor(i/25),k=i%25;if(a.kind===2&&panel<4&&k>=18&&k<=23)mark(false);else if(a.kind===3)grid(panel<4&&k>=8&&k<=16&&k%2===0?fg:k===1?sub:silver);break}
 }
 let lines=[];
 if(hatch&&Number.isFinite(a.x+a.y+a.w+a.h)&&a.w>1.2&&a.h>1.1&&a.w<=298&&a.h<=298){
  const inset=.38,y=a.y+inset,h=reducedY>0?reducedY-y:a.h-2*inset,x=a.x+inset,w=a.w-2*inset;
  const run=(x,w,ink)=>{if(w<.46)return;let step=Math.max(2.05,(w+h)/110,.52);for(let s=step*.48;s<w+h-.14;s+=step){let x0=Math.max(0,s-h),y0=Math.max(0,s-w),x1=Math.min(w,s),y1=Math.min(h,s);if(x1-x0<.18||y1-y0<.18)continue;lines.push({x:x+x0,y:y+y0,w:x1-x0,h:y1-y0,kind:3,align:2,stroke:.34,fg:ink,bg:-1,page:a.page})}};
  if(h>=.34){if(hatch===2){let gap=Math.max(.45,w*.21);run(x,gap,0xb9b9b9);run(x+w-gap,gap,0xb9b9b9)}else run(x,w,0x9b9b9b)}
 }
 return{base:a,decorations:lines};
}
export function legacyThemePlan(doc){
 const groups=new Map();for(let i=0;i<doc.items.length;i++){let e=doc.items[i];if(!e.group||!eligible(e.type))continue;let k=e.page+':'+e.group+':'+e.type;if(!groups.has(k))groups.set(k,legacyThemeTarget(doc,i))}
 return groups;
}
export function legacyThemeHatchAttributes(base,decoration){
 return{x1:decoration.x-base.x,y1:decoration.y-base.y+decoration.h,x2:decoration.x-base.x+decoration.w,y2:decoration.y-base.y,stroke:'#'+decoration.fg.toString(16).padStart(6,'0'),'stroke-width':String(decoration.stroke*25.4/72),fill:'none'};
}


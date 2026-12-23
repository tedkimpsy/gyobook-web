import metrics from './math-metrics.mjs';
import {parseFormula,formulaTypst,formulaRecord} from './public/formula.mjs';
const empty=()=>({w:0,u:0,d:0,p:[]});
function blend(b,c,x,y){b.w=Math.max(b.w,x+c.w);b.u=Math.max(b.u,c.u-y);b.d=Math.max(b.d,c.d+y);for(let q of c.p)b.p.push(q.kind==="line"?{...q,x:q.x+x,y:q.y+y,x2:q.x2+x,y2:q.y2+y}:{...q,x:q.x+x,y:q.y+y});return b}
function rule(b,x,y,x2,y2,t){b.p.push({kind:"line",x,y,x2,y2,t});b.w=Math.max(b.w,x2);b.u=Math.max(b.u,-Math.min(y,y2)+t/2);b.d=Math.max(b.d,Math.max(y,y2)+t/2)}
const relation=c=>[43,45,61,60,62,42,47,0xb1,0xd7,0xf7,0x2212,0x22c5,0x2248,0x2208,0x2209,0x2282,0x2286].includes(c)||(c>=0x2260&&c<=0x2265)||(c>=0x2190&&c<=0x2194);
const letter=c=>(c>=65&&c<=90)||(c>=97&&c<=122)||(c>=0x3b1&&c<=0x3d6)||c===0x3f1||c===0x3f5;
function glyph(v,em,italic=false){if(v==='-')v='−';let c=v.charCodeAt(0),m=metrics[c+':'+(italic?1:0)];if(!m)throw Error('Unknown native glyph metric U+'+c.toString(16));let side=relation(c)?em*.145:0;return {w:m.width*em+side*2,u:m.up*em,d:m.down*em,p:[{kind:'text',x:side+m.origin*em,y:0,v,em,italic}]}}
function box(n,em){let b=empty();switch(n.k){
 case"glyph":case"roman":return glyph(n.v,em,n.k==="glyph"&&letter(n.v.charCodeAt(0)));case"large":{let q=glyph(n.v,em*(["∫","∮"].includes(n.v)?1.54:1.32));blend(b,q,.06*em,(q.u-q.d)/2-.27*em);b.w+=.09*em;return b}
 case"space":b.w=em*[0,.1667,.22,.28,1,2][n.v];return b;case"op":for(let c of n.v)blend(b,glyph(c,em),b.w,0);b.w+=.1*em;return b;case"row":for(let c of n.list)blend(b,box(c,em),b.w,0);return b;
 case"fence":{let c=box(n.a,em),size=Math.max(em,(c.u+c.d)*.95),a=glyph(n.v,size),z=glyph(n.v==="("?")":"]",size);blend(b,a,0,(a.u-a.d+c.d-c.u)/2);blend(b,c,b.w+.015*em,0);blend(b,z,b.w+.015*em,(z.u-z.d+c.d-c.u)/2);return b}
 case"frac":{let a=box(n.a,.85*em),d=box(n.b,.85*em),w=Math.max(a.w,d.w)+.3*em,y=-.27*em;blend(b,a,(w-a.w)/2,y-a.d-.16*em);blend(b,d,(w-d.w)/2,y+d.u+.17*em);rule(b,.045*em,y,w-.045*em,y,.057*em);b.w=w;return b}
 case"root":{let c=box(n.a,em),q=n.b?box(n.b,.54*em):empty(),l=Math.max(.71*em,q.w+.37*em),w=l+c.w+.08*em,top=-Math.max(c.u,.6*em)-.1*em,bot=Math.max(c.d,.09*em)+.02*em,start=l-.65*em,tip=l-.05*em,mid=-.085*em;if(n.b)blend(b,q,0,top+.03*em-q.d);blend(b,c,l,0);rule(b,start,mid,start+.13*em,mid-.05*em,.055*em);rule(b,start+.13*em,mid-.05*em,start+.28*em,bot,.055*em);rule(b,start+.28*em,bot,tip,top,.055*em);rule(b,tip,top,w,top,.055*em);return b}
 case"attach":{let a=box(n.a,em),d=n.b?box(n.b,.64*em):empty(),u=n.c?box(n.c,.64*em):empty();if(["∑","∏","lim"].includes(n.a.v)){let w=Math.max(a.w,d.w,u.w);blend(b,a,(w-a.w)/2,0);if(n.b)blend(b,d,(w-d.w)/2,a.d+d.u+.11*em);if(n.c)blend(b,u,(w-u.w)/2,-a.u-u.d-.09*em)}else{let x=a.w+.022*em;blend(b,a,0,0);if(n.b)blend(b,d,x,Math.max(.27*em,a.d+.15*em));if(n.c)blend(b,u,x,-Math.max(.47*em,a.u*.68+u.d*.25))}return b}
 }}

export function measureFormula(source,width,pt=14){if(!Number.isFinite(width)||width<3.5||width>297.001||!Number.isFinite(pt)||pt<4||pt>100)throw Error('Invalid formula dimensions');const b=box(parseFormula(source),1),em=Math.min(pt*25.4/72,(width-2.5)/b.w);if(b.w<=0||em<5.25*25.4/72)throw Error('현재 단에서 수식을 읽을 수 있는 크기로 배치하기 어렵습니다.');const h=Math.max(6,2.5+(b.u+b.d)*em+.65);if(h>95)throw Error('수식 높이 한도 초과');return{w:width,h,em,box:b}}
export function formulaNativeRecord(source,{w=172,pt=14,fg=0x252f31,align=1,page=0,x=0,y=0}={}){const {h}=measureFormula(source,w,pt);return formulaRecord(source,{page,x,y,w,h,pt,fg,align})}
const fmt=n=>String(n);
export function formulaTypstPage(source,{w=172,h,pt=14,fg=0x252f31,align=1,landscape=false}={}){if(h===undefined)h=measureFormula(source,w,pt).h;formulaRecord(source,{w,h,pt,fg,align});const color='rgb("'+fg.toString(16).padStart(6,'0').toUpperCase()+'")',axis=['left','center','right'][align],math=formulaTypst(source),iw=Math.max(w-2.5,.1),ih=Math.max(h-2.5,.1);
 return '#set page(paper:"a4",margin:0mm'+(landscape?',flipped:true':'')+')\n#set text(font:("Pretendard","Segoe UI Emoji"),lang:"ko",top-edge:"cap-height",bottom-edge:"baseline")\n#place(top+left,dx:0mm,dy:0mm,block(width:'+w+'mm,height:'+h+'mm,inset:1.25mm,align('+axis+'+horizon,context {let t=box(text(font:("Cambria Math","New Computer Modern Math"),size:'+pt+'pt,fill:'+color+',$ '+math+' $));let m=measure(t);let s=calc.min(100%,'+iw+'mm/calc.max(0.01pt,m.width)*100%,'+ih+'mm/calc.max(0.01pt,m.height)*100%);scale(x:s,y:s,reflow:true,t)})))\n';
}

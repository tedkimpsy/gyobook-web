import {readRich,spans,PALETTE} from './rich-core.mjs';
export function hasRich(doc,index){let m=doc.meta.objectMap.get(index);return !!(m?.has('GYO_TEXT')||m?.has('GYO_TEXT2'))}
export const hasAnyRich=doc=>doc.meta.keyMap.has('GYO_TEXT')||doc.meta.keyMap.has('GYO_TEXT2');
// Only require the base face in PDF preflight if a visible source character
// actually uses it. Explicit run face metadata is checked independently.
export function richUsesBaseFont(doc,index,baseFace){
 if(!hasRich(doc,index))return true;
 let m=readRich(doc,index),norm=x=>String(x||'').trim().toLowerCase(),base=norm(baseFace);
 return spans(m).some(r=>m.text.slice(r.from,r.to).trim()&&(!r.face||norm(r.face)===base))
}

const color=n=>'#'+(n>>>0).toString(16).padStart(6,'0');
const htmlEscape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function style(run,base,zoom=1,pt=false){
 let s={};if(run.flags&1)s.fontWeight=base.bold?'400':'700';if(run.flags&2)s.fontStyle='italic';let d=[];if(run.flags&4)d.push('underline');if(run.flags&8)d.push('line-through');if(d.length)s.textDecoration=d.join(' ');
 if(run.face)s.fontFamily=JSON.stringify(run.face)+',Pretendard,"Malgun Gothic",sans-serif';
 if(run.size)s.fontSize=pt?run.size/100+'pt':run.size/100*zoom*96/72+'px';
 if(run.color>=0)s.color=color(run.color);
 let c=run.shade?PALETTE[run.shade]:run.marker,a=run.shade?1:run.opacity/100;
 if(c>=0)s.backgroundColor='rgba('+(c>>16&255)+','+(c>>8&255)+','+(c&255)+','+a+')';
 return s
}
export function paintRich(node,doc,index,zoom=1){let m=readRich(doc,index);node.replaceChildren();for(let r of spans(m)){let el=node.ownerDocument.createElement('span');el.className='rich-run';el.dataset.from=r.from;el.dataset.to=r.to;Object.assign(el.style,style(r,m.base,zoom));el.textContent=m.text.slice(r.from,r.to);node.append(el)}node.dataset.rich='1';return m}
export function standaloneUri(s){if(typeof s!=='string'||s.length>16384||!/^https?:\/\/[^/\s\\]/.test(s)||/[\s\\\x00-\x1f\x7f]/.test(s))return false;try{const u=new URL(s);return (u.protocol==='http:'||u.protocol==='https:')&&!!u.hostname}catch{return false}}
export function hasStandaloneUri(s){return String(s).replaceAll('\r','').split('\n').some(standaloneUri)}
export function richHtml(doc,index){let m=readRich(doc,index),rs=spans(m),offset=0;return m.text.split('\n').map(line=>{let from=offset,to=from+line.length;offset=to+1;let html=rs.filter(r=>r.to>from&&r.from<to).map(r=>{let css=Object.entries(style(r,m.base,1,true)).map(([k,v])=>k.replace(/[A-Z]/g,x=>'-'+x.toLowerCase())+':'+v).join(';');return '<span class="rich-run" '+(r.face?'data-required-font="'+htmlEscape(r.face)+'" ':'')+'style="'+htmlEscape(css)+'">'+htmlEscape(m.text.slice(Math.max(from,r.from),Math.min(to,r.to)))+'</span>'}).join('');if(standaloneUri(line))html='<a href="'+htmlEscape(line)+'" style="color:inherit;text-decoration:inherit">'+html+'</a>';return html}).join('\n')}
export function richOutputGuard(d){if(!hasAnyRich(d))return;for(const key of ['GYO_NOTE','GYO_GRID','GYO_EXAM','GYO_TEACHER_PAGE','GYO_ANSWERS','GYO_QANSWER','GYO_BOOKREF'])if(d.meta.keyMap.has(key))throw Error('부분 글자 서식과 '+key+'의 혼합 조판은 원본 보호를 위해 출력할 수 없습니다.');for(const key of ['GYO_TEXT','GYO_TEXT2'])for(let line of d.meta.keyMap.get(key)??[]){let hit=line.match(/^\s*GYO_TEXT2?\s+(\d+)(?:\s|$)/);if(!hit||!d.items[+hit[1]]||d.items[+hit[1]].kind!==0)throw Error('잘못된 부분 글자 서식 개체입니다.');readRich(d,+hit[1])}}

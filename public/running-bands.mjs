import {designState,DESIGN} from './document-design.mjs';
import {Scanner,layout,dimensions,makeItem,itemBlock} from './gyo.mjs';
export function bandsState(doc){let s={folio:doc.meta.keyMap.has('GYO_FOLIO'),masters:[],footers:[]};for(let [key,list] of [['GYO_MASTER',s.masters],['GYO_FOOTER',s.footers]])for(let row of (doc.meta.keyMap.get(key)||[])){let sc=new Scanner(row);sc.token();let local=sc.number(),id=sc.number(),align=sc.number(),folio=key==='GYO_MASTER'?sc.number():null,text=sc.q();if(![0,1].includes(local)||!Number.isInteger(id)||id<0||id>(local?doc.pages-1:3)||![0,1,2].includes(align)||folio!==null&&![0,1].includes(folio)||text.length>96||/[\r\n]/.test(text)||list.some(x=>x.local===local&&x.id===id))throw Error('머리말·꼬리말 형식이 올바르지 않습니다.');list.push({local,id,align,folio,text})}return s}
const quote=s=>'"'+String(s).replaceAll('\\','\\\\').replaceAll('"','\\\"')+'"';
export function saveBandState(doc,s){let tail=doc.tail;for(let row of doc.meta.rows.filter(r=>['GYO_MASTER','GYO_FOOTER','GYO_FOLIO'].includes(r.k)))tail=tail.replace(row.line,'');if(s.folio)tail+='\nGYO_FOLIO 1\n';for(let [key,list] of [['GYO_MASTER',s.masters],['GYO_FOOTER',s.footers]])for(let x of list){if(x.text.length>96||/[\r\n]/.test(x.text))throw Error('머리말·꼬리말은 96자 이내의 한 줄로 입력하세요.');tail+='\n'+[key,x.local,x.id,x.align,...(key==='GYO_MASTER'?[x.folio]:[]),quote(x.text)].join(' ')+'\n'}return tail}
const within=(a,b)=>Math.abs(a-b)<=.05;
function manual(doc,i,e,dim){if(e.kind||e.group||e.type||e.idx||itemBlock(doc,i)||e.data||!e.text||e.text.length>40||/[\r\n]/.test(e.text))return false;if(!within(e.x,dim.w-46)||!within(e.y,dim.h-15)||!within(e.w,27)||!within(e.h,5))return false;let text=e.text.normalize('NFKC').toLowerCase().replace(/\s+/g,'').replace(/[−–—]/g,'-');if(/^\(.*\)$|^\[.*\]$|^-.*-$|^·.*·$/.test(text))text=text.slice(1,-1);text=text.replace(/^(page|p\.|p|제)/,'');return /^\d{1,4}쪽?(\/\d{1,4}쪽?)?$/.test(text)}
const pick=(list,pg,opening)=>list.find(x=>x.local===1&&x.id===pg)||(opening?list.find(x=>x.local===0&&x.id===1):null)||list.find(x=>x.local===0&&x.id===(pg%2?2:3))||list.find(x=>x.local===0&&x.id===0);
// Original style_master.h design bands, projected only; no authored item or metadata mutation.
function designBands(doc,pg,s,pageItems,cover,opening){
 const q=designState(doc);if(!q.kind||cover.has(pg)||doc.meta.keyMap.has('GYO_EXAM'))return [];
 const l=layout(doc,pg),d=dimensions(doc,pg),c=DESIGN[q.kind],span=d.w-l.left-l.right,nonempty=pageItems.filter(({e})=>e.kind||e.text),top=Math.min(l.top,...nonempty.map(({e})=>e.y)),drawn=pageItems.some(({e})=>e.data==='docdesign:starter:1'),out=[];
 let chapter='',chapterNumber=0,current=null;for(let p=0;p<=pg;p++){if(cover.has(p))continue;let h=doc.items.filter(e=>e.page===p&&!e.kind&&!e.type&&e.data==='heading:h1'&&e.text).sort((a,b)=>a.y-b.y)[0];if(h){chapter=h.text.slice(0,96).split(/[\r\n]/)[0];chapterNumber++;if(p===pg)current=h}}
 const word=(text,x,y,w,align,fg=c.sub)=>{let width=text.length*25.4/72,pt=[8.5,8,7.5,7].find(v=>width*v<=w-.5);if(text&&!pt)return null;return makeItem({page:pg,x,y,w,h:4.7,pt:pt||8.5,step:1.21,align,fg,text})};
 const line=(x,y,w,fg,stroke)=>makeItem({page:pg,kind:3,x,y,w,h:0,pt:8,step:1.4,stroke,fg,bg:-1,text:''});
 // Global custom masters suppress the automatic theme top band, exactly as the native renderer.
 if(top>=12&&span>=64&&!s.masters.some(m=>m.local===0||m.local===1&&m.id===pg)){
  let y=Math.min(13,top-2.1),heading=q.title||chapter,right=q.use||(q.kind===2&&chapterNumber?'실습 '+chapterNumber:(chapter!==heading?chapter:'')),pad=q.kind===3?2.4:0,rb=right?Math.max(23,Math.min(span*.36,11+right.length*2.15)):0;
  let arrange=()=>[word(heading,l.left,y-6.3,span-rb-(rb?5:0),0),right?word(right,l.left+span-rb+pad,y-6.3,rb-2*pad,q.kind===3?1:2):null];
  let [a,b]=arrange();if(right&&(!a||!b)){let net=span-5-2*pad;rb=2*pad+Math.max(18,Math.min(net-28,net*right.length/(right.length+heading.length)));[a,b]=arrange()}
  if(!a||right&&!b)throw Error((pg+1)+'쪽 디자인 머리말: 문구를 줄이거나 별도 머리말을 지정하세요. 긴 문구의 다줄 자동 맞춤은 지원하지 않습니다.');
  if(b&&q.kind===3)out.push(makeItem({page:pg,kind:1,x:l.left+span-rb,y:b.y-.8,w:rb,h:y-1.25-(b.y-.8),fg:-1,bg:c.wash,text:''}));
  if(a.text)out.push(a);if(b?.text)out.push(b);out.push(line(l.left,y,span,c.line,.36));if(opening&&!drawn&&q.kind!==2)out.push(line(l.left,y+.92,q.kind===1?13:9,c.accent,.9));
 }
 if(q.kind===2&&!drawn&&current&&!nonempty.some(({e})=>e.x<l.left-.25)&&l.left>=17&&current.y>=l.top-.1&&current.y+9<=d.h-l.bottom){let x=l.left-12.9,y=current.y+.35,w=10.1,h=8.65;out.push(makeItem({page:pg,kind:1,x,y,w,h,fg:-1,bg:c.wash,text:''}));let n=word(String(chapterNumber).padStart(2,'0'),x+.75,y+2.05,w-1.5,1,c.title);if(!n)throw Error('워크북 장 번호 너비 부족');n.bold=1;out.push(n)}
 return out
}
export function runningElements(doc,pg,s=bandsState(doc)){
 let d=dimensions(doc,pg),l=layout(doc,pg),pageItems=doc.items.map((e,i)=>({e,i})).filter(({e})=>e.page===pg),cover=new Set(doc.items.filter(e=>e.data==='cover:title').map(e=>e.page));if(cover.has(pg))return [];
 let total=doc.pages-cover.size,number=pg+1-[...cover].filter(p=>p<pg).length,opening=pageItems.some(({e})=>e.kind===0&&e.type===0&&e.data==='heading:h1'),head=pick(s.masters,pg,opening),foot=pick(s.footers,pg,opening),manualFolio=pageItems.some(({e,i})=>manual(doc,i,e,d)),auto=s.folio&&!manualFolio&&(head?.folio??1),out=designBands(doc,pg,s,pageItems,cover,opening);
 let expand=t=>t.replaceAll('{쪽}',number).replaceAll('{전체}',total),band=(text,y,w,align)=>{let pt=9;while(pt>=8&&Array.from(text).length*pt*25.4/72>w-1)pt-=.5;if(pt<8)throw Error((pg+1)+'쪽: 머리말·꼬리말 문구를 줄이세요.');return makeItem({page:pg,x:l.left,y,w,h:4.5,pt,step:1.2,align,fg:0x465952,text})};
 if(head?.text){let top=Math.min(l.top,...pageItems.filter(({e})=>e.kind||e.text).map(({e})=>e.y));if(top<10)throw Error((pg+1)+'쪽: 머리말 위 여백을 늘리세요.');out.push(band(expand(head.text),Math.min(13,(top-4)*.5),d.w-l.left-l.right,head.align))}
 if(foot?.text){if(l.bottom<10)throw Error((pg+1)+'쪽: 꼬리말 아래 여백을 늘리세요.');let numbered=auto||manualFolio,contains=foot.text.includes('{쪽}'),y=numbered&&!contains&&l.bottom>=23?d.h-21:d.h-Math.max(8,Math.min(14.6,l.bottom-1.65)),w=d.w-l.left-l.right;if(numbered&&!contains&&l.bottom<23)w=Math.min(w,d.w-46+27-10-2-l.left);if(w<25)throw Error((pg+1)+'쪽: 꼬리말 폭이 부족합니다.');let f=band(expand(foot.text),y,w,foot.align);if(pageItems.some(({e})=>!manual(doc,doc.items.indexOf(e),e,d)&&(e.kind||e.text)&&e.w>0&&e.h>0&&e.x+e.w>f.x-.5&&e.x<f.x+f.w+.5&&e.y+e.h>f.y-.65&&e.y<f.y+f.h+.65))throw Error((pg+1)+'쪽: 꼬리말과 문서 요소가 겹칩니다.');out.push(f);if(contains)auto=false}
 if(auto)out.push(makeItem({page:pg,x:d.w-46,y:d.h-15,w:27,h:5,pt:9,step:1.2,align:2,bold:1,text:String(number).padStart(2,'0')}));return out
}

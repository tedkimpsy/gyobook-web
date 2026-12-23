
import {openGyo,blank,makeItem,serializeGyo,itemBlock,itemMeta,layout,dimensions} from './gyo.mjs';
// Strict subset of R54.5 WorkbookPrint::collect/projectQuestions.
// Do not use for general exam, mixed layouts, legacy formats, or publication.
const validCounts={41:[11],42:[8],43:[7],44:[7],45:[11],46:[10],130:[24],131:[34],132:[17],133:[29,23],134:[29,22],135:[25],136:[26],137:[26],138:[23],139:[18]};
const allowed=new Set(['GYO_FOLIO','GYO_EXAM','GYO_LAYOUT','GYO_BLOCK','GYO_QANSWER']);
const q=JSON.stringify;
// Q42's stored O/X responses are not user-editable labels. The leading circle
// can look identical to the answer O. Render only the exact fixed choice slots
// with a square; never rewrite the source or other user text.
export function examChoiceText(e,block){return Math.abs(block)===42&&e.kind===0&&e.idx===0&&e.data==='textbook:block:1'?e.text.replace(/^○([ \t]+[OX])$/,'□$1'):e.text}
// Only the fixed two Q42 answer slots have no user-managed positional meaning.
// Keep them a readable pair in both column widths; the physical source geometry
// remains untouched and arbitrary content, user-edited labels and other
// templates are never moved. The narrower hit area avoids overlapping choices.
const q42Choice=(e,block)=>Math.abs(block)===42&&e.kind===0&&e.idx===0&&e.align===0&&e.data==='textbook:block:1'?/^[○□][ \t]+([OX])$/.exec(e.text)?.[1]:undefined;
export function examChoicePosition(d,i,e=d.items[i]){
 let choice=q42Choice(e,itemBlock(d,i));if(!choice||!e.group||e.w<12)return e;
 let mate=d.items.find((a,j)=>a.page===e.page&&a.group===e.group&&a.w>=12&&Math.abs(a.y-e.y)<.01&&q42Choice(a,itemBlock(d,j))===(choice==='O'?'X':'O'));
 if(!mate)return e;let left=choice==='O'?e:mate,right=choice==='X'?e:mate;if(right.x-left.x<=28.001)return e;
 return {...e,x:choice==='X'?left.x+28:left.x,w:Math.min(e.w,24)};
}
export function examChoiceProjection(bytes){let d=openGyo(bytes),changed=false;
 const edits=d.items.map((e,i)=>{let q=examChoicePosition(d,i,e);return {text:examChoiceText(e,itemBlock(d,i)),x:q.x,w:q.w}});
 for(let [i,e] of d.items.entries()){let q=edits[i];if(q.text!==e.text||q.x!==e.x||q.w!==e.w){Object.assign(e,q);changed=true}}return changed?serializeGyo(d):bytes}
function fail(m){throw Error('시험지 분리 검증 중지: '+m)}
export function project(input){
 const d=openGyo(input);if(d.images.length||d.meta.rows.some(r=>!allowed.has(r.k)))fail('지원하지 않는 메타데이터/이미지');
 const singular=['GYO_FOLIO','GYO_EXAM','GYO_LAYOUT'];
 for(let k of singular){let n=d.meta.keyMap.get(k)?.length||0;if(n>1||k!=='GYO_FOLIO'&&n!==1)fail('중복 또는 누락된 문서 메타데이터 '+k)}
 const indexed=new Set();
 for(let r of d.meta.rows){
  let t=r.line.trim().split(/\s+/);if(r.k==='GYO_FOLIO'&&!/^GYO_FOLIO [01]$/.test(r.line.trim()))fail('쪽 번호 메타데이터 오류');
  if(r.k==='GYO_BLOCK'||r.k==='GYO_QANSWER'){
   let i=Number(t[1]),id=r.k+':'+i;if(!Number.isInteger(i)||i<0||i>=d.items.length||indexed.has(id))fail('객체 메타데이터 인덱스/중복');indexed.add(id);
   if(r.k==='GYO_QANSWER'&&(t.length!==3||t[2]!=='2'||d.items[i].idx<611||d.items[i].idx>615))fail('지원되지 않는 답안 공개 설정');
   if(r.k==='GYO_BLOCK'&&(t.length!==6||t[3]!=='0'||!validCounts[Math.abs(Number(t[2]))]||!Number.isFinite(Number(t[4]))||Number(t[4])<0||Number(t[4])>297||!Number.isFinite(Number(t[5]))||Number(t[5])< -1||Number(t[5])>30))fail('문항 흐름 메타데이터 오류');
  }
 }
 let exam=d.meta.keyMap.get('GYO_EXAM');if(exam?.length!==1)fail('정확한 시험지 설정 없음');
 let m=exam[0].trim().match(/^GYO_EXAM\s+([12])\s+("(?:\\.|[^"\\])*")\s+("(?:\\.|[^"\\])*")$/);if(!m)fail('시험지 헤더 형식');
 let cols=Number(m[1]),title=JSON.parse(m[2]),sub=JSON.parse(m[3]);
 for(let p=0;p<d.pages;p++){let l=layout(d,p);if(l.landscape||l.columns!==cols||l.left!==14||l.top!==30.5||l.bottom!==22||l.right!==14||l.gutter!==8)fail('혼합 또는 비표준 조판')}
 let groups=new Map();
 for(let [i,e] of d.items.entries()){
   let k=Math.abs(itemBlock(d,i));if(!validCounts[k]||e.group<=0||e.data!=='textbook:block:1')fail('허용되지 않은 문항 외 요소');
   const id=e.page+':'+e.group;if(!groups.has(id))groups.set(id,{p:e.page,k,members:[]});let g=groups.get(id);if(g.k!==k)fail('혼합 문항 구성요소');g.members.push([i,e])
 }
 let list=[];
 for(let g of groups.values()){
   if(!validCounts[g.k].includes(g.members.length))fail('문항 구성요소 수 불일치');
   let roles=[],body=new Set();for(let [i,e] of g.members){if(e.type!==0||e.kind>4)fail('미지원 문항 객체');if(e.idx>=610&&e.idx<=615){if(roles[e.idx-610])fail('정답 역할 중복');roles[e.idx-610]=[i,e]}else {if(itemMeta(d,i,'GYO_QANSWER'))fail('본문에 정답 메타데이터');if(g.k>=130){if(e.idx<620||e.idx>=620+g.members.length-6||body.has(e.idx)||e.idx===620&&e.kind!==0)fail('문항 구성 역할 오류');body.add(e.idx)}else if(e.idx!==0)fail('미지원 이전 문항 역할')}}
   if(g.k>=130&&body.size!==g.members.length-6)fail('문항 구성 역할 누락');if(roles.length!==6||Array.from(roles).some((r,j)=>!r||r[1].kind!==(j===1?1:0)))fail('정답 역할 누락');
   for(let [i,e] of roles.slice(1)){if(itemMeta(d,i,'GYO_QANSWER')?.trim()!=='GYO_QANSWER '+i+' 2'||e.w!==0||e.h!==0)fail('정답 끝 수록 모드 외 또는 여백 재조판 필요')}
   if(roles[2][1].text!=='정답'||roles[4][1].text!=='해설')fail('정답/해설 제목 불일치');
   let stem=roles[0][1];let col=cols===1?0:Math.min(1,Math.max(0,Math.floor((stem.x-14)/95)));list.push({...g,roles,col,x:stem.x,y:stem.y});
 }
 list.sort((a,b)=>a.p-b.p||a.col-b.col||a.y-b.y||a.x-b.x);
 if(!list.length)fail('문항 없음');
 const s=blank();s.pages=d.pages;s.tail='\nGYO_FOLIO 1\n';s.items=d.items.map((e,i)=>({e,i})).filter(({e})=>!(e.idx>=611&&e.idx<=615)&&e.idx!==620).map(({e,i})=>makeItem({...examChoicePosition(d,i,e),text:examChoiceText(e,itemBlock(d,i)),raw:undefined,original:undefined,data:'',group:0,idx:0,type:0}));
 for(let p=0;p<d.pages;p++){
   s.items.push(makeItem({page:p,x:14,y:7.7,w:182,h:4.15,pt:8.7,step:1.2,fg:0x49545c,text:sub}),makeItem({page:p,x:14,y:13.5,w:182,h:9,pt:17.3,step:1.2,bold:1,text:title}),makeItem({page:p,kind:3,x:14,y:25.4,w:182,h:0,stroke:.7,fg:0x222426}),makeItem({page:p,x:14,y:282,w:182,h:5,pt:9,align:1,text:String(p+1)}));
 }
 for(let [i,g] of list.entries()){
   let stem=g.roles[0][1],explicit=g.members.find(([_,e])=>e.idx===620)?.[1];let n=explicit?makeItem({...explicit,raw:undefined,original:undefined,data:'',group:0,idx:0,type:0}):makeItem({page:g.p,x:14+g.col*95,y:stem.y,w:6.15,h:6,pt:stem.pt,bold:1});n.text=String(i+1)+'.';s.items.push(n)
 }
 const student=serializeGyo(s);
 // Key uses flow layout, not the Windows line-fitting algorithm.
 let key='#set page(paper:"a4",margin:(left:20mm,right:20mm,top:25mm,bottom:23mm),numbering:"1")\n#set text(font:("Pretendard","Noto Sans CJK KR","Malgun Gothic"),lang:"ko",size:10.5pt)\n#set par(leading:6pt,spacing:6pt)\n#text(size:17pt,weight:"bold")[정답과 해설]\n#v(7mm)\n';
 const literal=x=>'#('+q(x)+')';
 for(let [i,g] of list.entries()){let stem=g.roles[0][1],answer=g.roles[3][1].text,explain=g.roles[5][1].text;key+='#text(size:11.5pt,weight:"bold")['+literal(String(i+1)+'. '+stem.text.split(/\r?\n/)[0]+'  ('+(g.p+1)+'쪽)')+']\n#v(2mm)\n#strong[정답]\n'+literal(answer)+'\n\n#strong[해설]\n'+literal(explain)+'\n#v(6mm)\n'}
 return {student,key,questions:list.map((g,i)=>({ordinal:i+1,sourcePage:g.p+1,stem:g.roles[0][1].text,answer:g.roles[3][1].text,explanation:g.roles[5][1].text}))};
}
export function questionTemplate(source,title='평가 문항'){
 if(source.pages!==1||source.images.length||source.meta.rows.some(r=>!['GYO_FOLIO','GYO_BLOCK'].includes(r.k)))fail('원본 문항 형식');
 let d=openGyo(serializeGyo(source)),visible=d.items.filter(e=>!(e.idx>=611&&e.idx<=615)),lo=Math.min(...visible.map(e=>e.x)),top=Math.min(...visible.map(e=>e.y)),right=Math.max(...visible.map(e=>e.x+e.w)),bottom=Math.max(...visible.map(e=>e.y+e.h));
 if(right-lo>182||bottom-top>244)fail('문항이 시험지 한 쪽에 들어가지 않습니다.');
 for(let [i,e] of d.items.entries()){if(e.idx>=611&&e.idx<=615){e.x=14;e.y=30.5;e.w=e.h=0;d.tail+='\nGYO_QANSWER '+i+' 2\n'}else{e.x+=14-lo;e.y+=30.5-top}}
 d.tail+='\nGYO_EXAM 1 '+JSON.stringify(title.slice(0,68))+' ""\nGYO_LAYOUT 14 14 30.5 22 6 8 1\n';
 if(!visible.some(e=>e.idx===620)){let stem=d.items.find(e=>e.idx===610);if(stem&&/^\d{2} {3}/.test(stem.text)){stem.text=stem.text.replace(/^\d{2} {3}/,'');stem.x+=7.1;stem.w-=7.1}}
 let out=openGyo(serializeGyo(d));project(serializeGyo(out));return out
}
export function appendQuestionPage(dest,source){
 let previous=project(serializeGyo(dest));let incoming=questionTemplate(source,'문항');
 if(layout(dest,0).columns!==1)fail('두 단 시험지에서 새 문항 서식의 페이지 추가는 아직 지원하지 않습니다.');
 let d=openGyo(serializeGyo(dest)),off=d.items.length,groupOffset=Math.max(0,...d.items.map(e=>e.group)),pg=d.pages++;
 for(let e of incoming.items)d.items.push({...e,page:pg,group:e.group+groupOffset,raw:undefined,original:undefined});
 for(let r of incoming.meta.rows){if(!['GYO_BLOCK','GYO_QANSWER'].includes(r.k))continue;d.tail+='\n'+r.line.trim().replace(/^(\S+)\s+\d+/,'$1 '+(r.id+off))+'\n'}
 let old=d.meta.keyMap.get('GYO_EXAM')?.[0];if(old){let m=old.trim().match(/^GYO_EXAM\s+([12])\s+("(?:\\.|[^"\\])*")\s+("(?:\\.|[^"\\])*")$/);if(m){let sub=JSON.parse(m[3]),updated=sub.replace(new RegExp('(?:^|(?<= · ))'+previous.questions.length+'문항(?=$| · )'),(previous.questions.length+1)+'문항').trim();if(updated!==sub)d.tail=d.tail.replace(old,'GYO_EXAM '+m[1]+' '+m[2]+' '+JSON.stringify(updated)+'\n')}}
 d=openGyo(serializeGyo(d));project(serializeGyo(d));return {doc:d,page:pg,selection:d.items.findIndex((e,i)=>i>=off&&e.idx===610)}
}

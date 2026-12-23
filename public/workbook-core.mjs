import {blank,makeItem,openGyo,serializeGyo,itemMeta,itemBlock,layout,dimensions,remapIndexedRecord} from './gyo.mjs';
import {questionTemplate,project} from './exam.mjs';
import {classifyExport} from './export-policy.mjs';
const mm=25.4/72,counts={41:[11],42:[8],43:[7],44:[7],45:[11],46:[10],130:[24],131:[34],132:[17],133:[29,23],134:[29,22],135:[25],136:[26],137:[26],138:[23],139:[18]},role=e=>e.idx>=610&&e.idx<=615&&e.data==='textbook:block:1',kind=(d,i)=>Math.abs(itemBlock(d,i)),clone=e=>makeItem({...e,raw:undefined,original:undefined}),check=(x,m)=>{if(!x)throw Error(m)};
const supported=new Set(['GYO_ANSWERS','GYO_TEACHER_PAGE','GYO_FOLIO','GYO_LAYOUT','GYO_LAYOUT_H','GYO_SHEET','GYO_SHEET_H','GYO_BLOCK','GYO_QANSWER','GYO_QORD','GYO_FONT','GYO_TYPO','GYO_KWORD','GYO_SIZED','GYO_TEXT','GYO_TEXT2','GYO_CELL','GYO_GAP']);
function inspect(d){
 const c=classifyExport(d);check(!c.exam,'시험지에는 별도의 답안지 출력 메뉴를 사용하세요.');check(!c.legacyPages.length,'구판 답안은 역할을 확인할 수 없어 자동 변환하지 않습니다.');
 let rows=d.meta.keyMap.get('GYO_ANSWERS')??[],mode=0;check(rows.length<=1,'중복된 워크북 배치 정보');if(rows.length){let m=rows[0].trim().match(/^GYO_ANSWERS ([012])$/);check(m,'잘못된 워크북 배치 정보');mode=+m[1]}
 let teacher=new Map();for(let row of d.meta.keyMap.get('GYO_TEACHER_PAGE')??[]){let m=row.trim().match(/^GYO_TEACHER_PAGE (\d+) ([01])$/);check(m&&+m[1]<d.pages&&!teacher.has(+m[1]),'교사용 쪽 지정 오류');teacher.set(+m[1],m[2]==='1')}
 return {mode,teacher};
}
export function workbookSettings(d){let x=inspect(d);return {placement:x.mode,teacherPages:[...x.teacher].filter(([,v])=>v).map(([p])=>p)}}
export function setWorkbookPlacement(d,mode){inspect(d);check([0,1,2].includes(mode),'잘못된 배치');let c=openGyo(serializeGyo(d));c.tail=c.tail.replace(/(?:^|\n)GYO_ANSWERS [012](?=\r?\n|$)/g,'');c.tail+='\nGYO_ANSWERS '+mode+'\n';return openGyo(serializeGyo(c))}
export function toggleWorkbookTeacher(d,page){let v=inspect(d);check(Number.isInteger(page)&&page>=0&&page<d.pages,'쪽 번호 오류');let c=openGyo(serializeGyo(d));c.tail=c.tail.replace(new RegExp('(?:^|\\n)GYO_TEACHER_PAGE '+page+' [01](?=\\r?\\n|$)','g'),'');c.tail+='\nGYO_TEACHER_PAGE '+page+' '+(v.teacher.get(page)?0:1)+'\n';return openGyo(serializeGyo(c))}
function collect(d){
 let groups=new Map(),indexed=new Set();for(let r of d.meta.rows){check(supported.has(r.k),'이 원고의 '+r.k+' 속성은 워크북 안전 투영에서 아직 지원하지 않습니다. 원본은 유지됩니다.');if(r.id!==undefined){let k=r.k+':'+r.id;check(Number.isInteger(r.id)&&r.id>=0&&r.id<d.items.length&&!indexed.has(k),'중복 또는 잘못된 객체 정보');indexed.add(k)}}
 for(let [i,e] of d.items.entries()){let k=kind(d,i);if(!counts[k]&&!role(e)&&!(e.data==='textbook:block:1'&&e.idx>=620&&e.idx<=647))continue;check(counts[k]&&e.data==='textbook:block:1'&&e.group>0&&e.page>=0&&e.page<d.pages,'문항 역할 또는 그룹 오류');let key=e.page+':'+e.group;if(!groups.has(key))groups.set(key,{p:e.page,group:e.group,k,ids:[],roles:new Map(),local:0});let g=groups.get(key);check(g.k===k,'문항 유형 혼합');g.ids.push(i);if(role(e)){check(!g.roles.has(e.idx),'중복 문항 역할');g.roles.set(e.idx,i)}}
 for(let g of groups.values()){
  check(counts[g.k].includes(g.ids.length)&&g.roles.size===6&&[610,611,612,613,614,615].every(n=>g.roles.has(n)),'문항 필수 역할 불일치');let shadow=blank();shadow.items=g.ids.map(i=>makeItem({...clone(d.items[i]),page:0}));shadow.tail='\n';
  for(let [j,i] of g.ids.entries()){let row=itemMeta(d,i,'GYO_BLOCK');check(row,'문항 속성 누락');shadow.tail+='\n'+remapIndexedRecord(row,j).trim()+'\n'}
  // The existing strict question projector validates count, roles, rich ordinal and content types. Never use its projection as workbook output.
  project(serializeGyo(questionTemplate(openGyo(serializeGyo(shadow)),'워크북 검증')));
  let modes=new Set();for(let n=611;n<=615;n++){let i=g.roles.get(n),row=itemMeta(d,i,'GYO_QANSWER');if(row){let m=row.trim().match(/^GYO_QANSWER \d+ ([012])$/);check(m,'문항 개별 배치 오류');modes.add(+m[1])}else modes.add(0)}check(modes.size===1,'문항 개별 배치 불일치');g.local=[...modes][0];g.stem=d.items[g.roles.get(610)];
  for(let [i,e] of d.items.entries())if(e.page===g.p&&e.group===g.group)check(g.ids.includes(i),'문항 그룹 안의 검증되지 않은 개체');
 }
 for(let r of d.meta.rows.filter(r=>r.k==='GYO_QANSWER')){let e=d.items[r.id];check(e&&e.idx>=611&&e.idx<=615&&role(e),'문항 밖의 답안 배치 정보')}
 return [...groups.values()].sort((a,b)=>a.p-b.p||a.stem.y-b.stem.y||a.stem.x-b.stem.x);
}
const layoutRow=(n,l)=>'GYO_SHEET'+(l.landscape?'_H':'')+' '+n+' '+[l.left,l.right,l.top,l.bottom,l.gap,l.gutter,l.columns].join(' ');
export function projectWorkbook(d,variant,measure){
 check(['document','student','key','inline'].includes(variant),'워크북 출력 종류 오류');const {mode,teacher}=inspect(d),policy=classifyExport(d);if(!policy.roles&&policy.keys.every(k=>['GYO_ANSWERS','GYO_TEACHER_PAGE'].includes(k))&&![...teacher.values()].some(Boolean)){let ordinary=openGyo(serializeGyo(d));ordinary.tail=ordinary.tail.replace(/(?:^|\n)GYO_(?:ANSWERS [012]|TEACHER_PAGE \d+ [01])(?=\r?\n|$)/g,'');let result=openGyo(serializeGyo(ordinary));check(!classifyExport(result).restricted,'워크북 설정 외 보호 정보가 남았습니다.');return result}const groups=collect(d);check(groups.length||teacher.size,'워크북에 문항 또는 교사용 쪽이 없습니다.');check(!d.images.length,'이미지 포함 워크북은 안전 투영 추가 검증이 필요합니다.');
 if(variant==='inline')check(!groups.some(g=>g.local===2),'뒤쪽 정답 지정 문항은 문서 기본 배치 또는 학생용 출력으로 선택하세요.');
 const hidePages=variant==='student'||variant==='document'&&mode===2,tailPages=variant==='key'||variant==='document'&&mode===1;
 let order=[];for(let pg=0;pg<d.pages;pg++)if(!teacher.get(pg)||!hidePages&&!tailPages)order.push(pg);if(tailPages)for(let pg=0;pg<d.pages;pg++)if(teacher.get(pg))order.push(pg);
 check(order.length,'공개 쪽이 없습니다.');let pgMap=new Map(order.map((p,i)=>[p,i])),out=blank();out.pages=order.length;out.tail='\n';let fo=d.meta.keyMap.get('GYO_FOLIO')?.[0];if(fo)out.tail+=fo.trim()+'\n';for(let [i,p] of order.entries())out.tail+=layoutRow(i,layout(d,p))+'\n';
 let selected=groups.filter(g=>pgMap.has(g.p)).sort((a,b)=>pgMap.get(a.p)-pgMap.get(b.p)||a.stem.y-b.stem.y||a.stem.x-b.stem.x),hidden=new Set(),keys=[],questionIds=new Set(groups.flatMap(g=>g.ids));
 selected.forEach((g,j)=>{let pos=variant==='student'?2:variant==='key'?1:variant==='inline'?0:g.local===1?0:g.local===2?1:mode;g.ordinal=j+1;g.position=pos;if(pos===1)keys.push(g);if(pos!==0)for(let n=611;n<=615;n++)hidden.add(g.roles.get(n));else{for(let n=611;n<=615;n++)check(d.items[g.roles.get(n)].w>0&&d.items[g.roles.get(n)].h>0,'본문 아래 답안 영역이 없습니다.')}})
 let idxMap=new Map();for(let [i,e] of d.items.entries()){if(!pgMap.has(e.page)||hidden.has(i))continue;let a=clone(e);a.page=pgMap.get(e.page);if(questionIds.has(i)){a.data='';a.group=0;a.idx=0;a.type=0}idxMap.set(i,out.items.length);out.items.push(a)}
 for(let row of d.meta.rows){if(row.id===undefined||!idxMap.has(row.id))continue;if(questionIds.has(row.id)&&['GYO_BLOCK','GYO_QANSWER','GYO_QORD'].includes(row.k))continue;out.tail+=remapIndexedRecord(row.line,idxMap.get(row.id)).trim()+'\n'}
 // Native-safe column compaction only when every intersecting item is a flow block and no item crosses an omitted answer frame.
 for(let pg of order){const l=layout(d,pg);if(l.columns!==1)continue;let cuts=selected.filter(g=>g.p===pg&&g.position!==0).map(g=>{let e=d.items[g.roles.get(611)];return [e.y,e.y+e.h]}).filter(x=>x[1]>x[0]+.01).sort((a,b)=>a[0]-b[0]);if(!cuts.length)continue;let candidates=[];let safe=true;for(let [i,e] of d.items.entries()){if(e.page!==pg||!idxMap.has(i)||e.y+e.h<cuts[0][0]-.01)continue;if(itemBlock(d,i)<=0||e.data==='flow:click'||cuts.some(([a,b])=>e.y+e.h>a+.01&&e.y<b-.01)){safe=false;break}candidates.push(i)}if(safe)for(let i of candidates){let e=out.items[idxMap.get(i)],amount=cuts.reduce((s,[a,b])=>s+(e.y+.01>=b?b-a:0),0);e.y-=amount}}
 // Preserve question text; normal native rich ordinal remains in the original body. Answer-page labels are separately numbered.
 let y=25,pg=-1,answerLayout={left:20,right:20,top:25,bottom:23,gap:4,gutter:8,columns:1,landscape:false};const bottom=274,w=170;
 const lines=e=>{let a=measure(e);check(Array.isArray(a)&&a.length&&a.every(x=>typeof x==='string'),'정답·해설 줄바꿈을 확인할 수 없습니다.');return a};const h=e=>(1.1+Math.max(0,lines(e).length-1)*e.step)*e.pt*mm;
 const text=(t,pt,bold=0)=>makeItem({x:20,y:0,w,h:0,pt,step:1.5,text:t,bold});
 function place(e){e.page=pg;e.y=y;e.h=h(e)+.5;check(y+e.h<=bottom+.01,'정답·해설 넘침: 출력하지 않았습니다.');out.items.push(e);y+=e.h}
 function next(){pg=out.pages++;check(pg<2000,'정답·해설 쪽 한도');out.tail+=layoutRow(pg,answerLayout)+'\n';y=25;place(text(pg===order.length?'정답과 해설':'정답과 해설 (계속)',17,1));y+=7}
 let refs=new Map();if(keys.length){next();for(let g of keys){let title=g.stem.text.split(/\r?\n/)[0].replace(/^\d{1,3}(?:\.   |   )/,'');let heading=text(g.ordinal+'. '+title+'  ('+(pgMap.get(g.p)+1)+'쪽)',11.5,1),answer=text(d.items[g.roles.get(613)].text,10.5),explain=text(d.items[g.roles.get(615)].text,10.5);let ah=text('정답',10,1),eh=text('해설',10,1),boxes=variant==='document';if(boxes)for(let e of [ah,answer,eh,explain]){e.x+=3;e.w-=6}
 let all=h(heading)+h(ah)+h(answer)+h(eh)+h(explain)+(boxes?23:16);check(all<bottom-25-22,'긴 답안 분할은 별도 안전 검증이 필요합니다. 원본 유지.');if(y+all>bottom)next();place(heading);y+=2;let frame=null;if(boxes){frame=makeItem({...clone(d.items[g.roles.get(611)]),page:pg,x:20,y,w,h:0,group:0,type:0,idx:0,data:''});out.items.push(frame);y+=3}place(ah);place(answer);y+=2;place(eh);place(explain);if(frame){frame.h=y-frame.y+3;y+=3}y+=6;let p=pgMap.get(g.p);if(!refs.has(p))refs.set(p,[]);refs.get(p).push([g.ordinal,pg+1])}}
 for(let [page,entries] of refs){let l=layout(d,order[page]),dim=dimensions(d,order[page]),a=makeItem({page,x:l.left,y:0,w:dim.w-l.left-l.right,h:0,pt:9,step:1.5,align:2,fg:0x37645b,text:entries.map(([n,p])=>n+'번 해설 '+p+'쪽').join('   ·   ')});a.h=h(a)+.5;a.y=dim.h-l.bottom-a.h;if(a.y>=l.top&&!out.items.some(e=>e.page===page&&e.y+e.h>a.y-1&&e.y<dim.h-l.bottom+1&&e.w>0))out.items.push(a)}
 let result=openGyo(serializeGyo(out));check(!classifyExport(result).restricted,'투영 결과에 보호 역할이 남았습니다.');return result;
}

export function workbookReady(d){try{if(!d.meta.keyMap.has('GYO_ANSWERS')&&!d.meta.keyMap.has('GYO_TEACHER_PAGE'))return false;inspect(d);return true}catch{return false}}

export function workbookCapability(d){try{const {teacher}=inspect(d),groups=collect(d);if(d.images.length)return {enabled:false,reason:'이미지가 있는 보호 문서의 워크북 투영은 추가 검증이 필요합니다.'};return groups.length||[...teacher.values()].some(Boolean)?{enabled:true,reason:''}:{enabled:false,reason:'Windows에서 작성한 일반 워크북 문항 또는 교사용 쪽이 포함된 문서를 먼저 여세요. 빈 문서는 일반 문서 편집을 사용하세요.'}}catch(e){return {enabled:false,reason:e.message}}}

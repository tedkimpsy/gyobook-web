// Interleaved ordinary and teacher-only instruction pages. Never convert question
// members to unlabelled textbook text; validate the original page roles first.
import {openGyo,serializeGyo,makeItem,blank,remapIndexedRecord} from './gyo.mjs';
import {classifyExport} from './export-policy.mjs';
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const copy=(e,page)=>makeItem({...e,page,raw:undefined,original:undefined});
const finish=d=>openGyo(serializeGyo(d));
const oLayout='19 19 25 25 4 8 1',qLayout=c=>'14 14 30.5 22 6 8 '+c;
const qKeys=new Set(['GYO_BLOCK','GYO_QANSWER']);
const known=new Set(['GYO_FOLIO','GYO_LAYOUT','GYO_EXAM_START','GYO_EXAM','GYO_TEACHER_PAGE','GYO_ANSWERS',...qKeys]);
function header(d,opts,plain=false){d.tail='\nGYO_FOLIO 1\nGYO_EXAM '+opts.columns+' '+JSON.stringify(opts.title)+' '+JSON.stringify(opts.metadata)+'\nGYO_LAYOUT '+(plain?oLayout:qLayout(opts.columns))+'\n'}
export function isExamOrdinaryPage(d,pg,start){
 if(pg<start)return true;
 return (d.meta.keyMap.get('GYO_TEACHER_PAGE')??[]).some(line=>new RegExp('^GYO_TEACHER_PAGE '+pg+' [01]$').test(line.trim()))
}
export function hasInterleaves(d,start){return (d.meta.keyMap.get('GYO_TEACHER_PAGE')??[]).some(line=>{const m=/^GYO_TEACHER_PAGE (\d+) [01]$/.exec(line.trim());return m&&+m[1]>=start})}
function subset(d,pages,opts){
 const picked=blank(),pageMap=new Map(pages.map((p,i)=>[p,i])),itemMap=new Map();picked.pages=pages.length;header(picked,opts);
 for(let [i,e] of d.items.entries())if(pageMap.has(e.page)){itemMap.set(i,picked.items.length);picked.items.push(copy(e,pageMap.get(e.page)))}
 for(let r of d.meta.rows)if(qKeys.has(r.k)&&itemMap.has(r.id))picked.tail+=remapIndexedRecord(r.line,itemMap.get(r.id)).trim()+'\n';
 return finish(picked)
}
export function mixedParts(d,opts,plain){
 const allowed=new Map(),pages=Array.from({length:d.pages},()=>[]);
 check(!d.images.length && !d.meta.rows.some(r=>!known.has(r.k)),'시험지와 설명 쪽에 지원하지 않는 개체나 설정이 있습니다.');
 for(let key of ['GYO_FOLIO','GYO_LAYOUT','GYO_EXAM'])check((d.meta.keyMap.get(key)?.length??0)<=1,'중복 시험지 설정');
 let base=d.meta.keyMap.get('GYO_LAYOUT')?.[0]?.trim();check(base==='GYO_LAYOUT '+(opts.start?oLayout:qLayout(opts.columns))||opts.start&&!base,'혼합 시험지의 용지 설정을 확인하세요.');
 const folio=d.meta.keyMap.get('GYO_FOLIO')?.[0]?.trim();check(!folio||/^GYO_FOLIO [01]$/.test(folio),'쪽 번호 설정 오류');
 for(let row of d.meta.keyMap.get('GYO_TEACHER_PAGE')??[]){let m=/^GYO_TEACHER_PAGE (\d+) ([01])$/.exec(row.trim()),pg=Number(m?.[1]);check(m&&Number.isSafeInteger(pg)&&pg>=0&&pg<d.pages&&!allowed.has(pg),'교사용 쪽 지정 중복 또는 범위 오류');allowed.set(pg,m[2]==='1')}
 for(let [i,e] of d.items.entries()){check(Number.isInteger(e.page)&&pages[e.page],'쪽 범위 오류');pages[e.page].push(e);if(e.page<opts.start||allowed.has(e.page))check(plain(e)&&!d.meta.objectMap.has(i),'설명 쪽에 문항·답안 역할 또는 지원하지 않는 개체가 있습니다.')}
 for(let r of d.meta.rows)if(qKeys.has(r.k))check(Number.isInteger(r.id)&&d.items[r.id],'시험지 개체 번호를 확인하세요.');
 let seq=[],qpages=[],prev=null,ord=[];
 for(let pg=0;pg<d.pages;pg++){if(pg<opts.start||allowed.has(pg)){
  check(pg<opts.start||pages[pg].length>0,'빈 쪽을 교사용 또는 설명 쪽으로 자동 해석할 수 없습니다.');
  ord.push(pg);seq.push({items:pages[pg],teacher:allowed.get(pg)??false,marked:allowed.has(pg),pg});prev=null;
 }else{check(pages[pg].length,'비어 있는 문항 쪽을 확인하세요.');qpages.push(pg);if(!prev){prev={pages:[]};seq.push(prev)}prev.pages.push(pg)}}
 check(qpages.length&&qpages[0]===opts.start,'첫 시험지 쪽을 확인하세요.');
 // Avoid quadratic corpus scans: legacy-hint tests operate on these ordinary pages only.
 const ordinary=blank();ordinary.items=ord.flatMap(pg=>pages[pg]);check(!classifyExport(ordinary).restricted,'일반 설명 쪽에 별도의 답안 또는 문항이 포함되어 있습니다.');
 return {seq,qpages,base:subset(d,qpages,opts),slice:ids=>subset(d,ids,opts),folio:folio==='GYO_FOLIO 1',opts}
}
export function assembleExam(seq,opts,folio){
 const out=blank(),start=seq.findIndex(b=>b.doc);check(start>=0,'문항 구간이 없습니다.');let cursor=0,lastGroup=0;header(out,opts,start>0);
 if(!folio)out.tail=out.tail.replace('GYO_FOLIO 1\n','');if(start)out.tail+='GYO_EXAM_START '+start+'\n';if(opts.placement)out.tail+='GYO_ANSWERS '+opts.placement+'\n';
 for(let b of seq){if(!b.doc){if(b.marked||cursor>=start)out.tail+='GYO_TEACHER_PAGE '+cursor+' '+Number(b.teacher)+'\n';for(let e of b.items)out.items.push(copy(e,cursor));cursor++;continue}
  const offset=out.items.length,grp=new Map();for(let e of b.doc.items){const key=e.page+':'+e.group;if(!grp.has(key))grp.set(key,++lastGroup);const next=copy(e,cursor+e.page);next.group=grp.get(key);out.items.push(next)}
  for(let r of b.doc.meta.rows)if(qKeys.has(r.k))out.tail+=remapIndexedRecord(r.line,offset+r.id).trim()+'\n';cursor+=b.doc.pages
 }check(cursor<=2000&&out.items.length<100000,'문서 크기 한도 초과');out.pages=cursor;return finish(out)
}
export function insertOrdinaryAfter(d,pg,teacher,text,measure){
 check(Number.isInteger(pg)&&pg>=0&&pg<d.pages&&d.pages<2000,'삽입할 쪽을 확인하세요.');
 check(typeof text==='string'&&text.trim()&&text.length<=3000&&!/[\u0000-\u0008\u000b-\u001f\u007f\ue001-\uf8ff]/.test(text),'설명 내용을 확인하세요.');
 const out=finish(d),at=pg+1;out.pages++;for(let e of out.items)if(e.page>=at)e.page++;
 out.tail=out.tail.replace(/^GYO_TEACHER_PAGE (\d+) ([01])$/gm,(_m,p,b)=>'GYO_TEACHER_PAGE '+(+p>=at?+p+1:+p)+' '+b).replace(/^GYO_EXAM_START (\d+)$/gm,(_m,p)=>'GYO_EXAM_START '+(+p>=at?+p+1:+p));
 out.tail+='\nGYO_TEACHER_PAGE '+at+' '+Number(!!teacher)+'\n';const e=makeItem({page:at,x:19,y:25,w:172,h:0,pt:11,step:1.6,idx:-3,text});const rows=measure(e);check(Array.isArray(rows)&&rows.length>0,'문단 줄 수를 확인하세요.');e.h=(1.1+(rows.length-1)*e.step)*e.pt*25.4/72+.28;check(e.h<=247,'한 쪽에 들어가는 설명을 입력하세요.');out.items.push(e);return finish(out)
}
export function changeOrdinaryPolicy(d,opts,placement,page,teacher){
 check([0,1,2].includes(placement),'정답 배치 범위 오류');
 const out=finish(d);out.tail=out.tail.replace(/^GYO_ANSWERS [012]\s*$/gm,'');if(placement)out.tail+='\nGYO_ANSWERS '+placement+'\n';
 if(page!==null){check(Number.isInteger(page)&&page>=0&&page<d.pages&&isExamOrdinaryPage(d,page,opts.start),'일반 설명 쪽을 선택하세요.');out.tail=out.tail.replace(new RegExp('^GYO_TEACHER_PAGE '+page+' [01]\\s*$','gm'),'');out.tail+='\nGYO_TEACHER_PAGE '+page+' '+Number(!!teacher)+'\n'}
 return finish(out)
}

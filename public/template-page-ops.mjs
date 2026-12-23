import {readDocumentMeta,serializeDocumentMeta,baseLayout,setBand} from './document-meta.mjs';
const idxKeys=new Set(["GYO_GENOGRAM","GYO_FILL_COLUMN","GYO_QORD","GYO_QANSWER","GYO_KWORD","GYO_SIZED","GYO_ROLE","GYO_TYPO","GYO_FONT","GYO_COLUMN_END","GYO_CELL","GYO_BLOCK","GYO_GAP","GYO_TEXT","GYO_TEXT2","GYO_SPARK_CELL","GYO_BOOKREF"]);
const globalKeys=new Set(["GYO_STYLE","GYO_SKIN","GYO_DESIGN"]);
const fail=s=>{throw Error(s)};
const check=(v,s)=>{if(!v)fail(s)};
const key=s=>s.trimStart().split(/\s/,1)[0];
const storyTag=/^webflow:v1:[0-9a-f-]{36}$/;
function flowSpans(doc){let spans=new Map();for(let e of doc.items){if(e.kind!==0||!storyTag.test(e.data??''))continue;let q=spans.get(e.data);if(q){q.a=Math.min(q.a,e.page);q.b=Math.max(q.b,e.page)}else spans.set(e.data,{a:e.page,b:e.page})}return spans}
const idxPattern=k=>k==="GYO_SPARK_CELL"?/^(\s*GYO_SPARK_CELL\s+\d+\s+)(\d+)(?=\s)/:/^(\s*\S+\s+)(\d+)(?=\s|$)/;
function inspect(doc){
 let m=readDocumentMeta(doc),indexed=new Map(),globals=[],safety=[],teacher={};
 for(let s of m.other){let k=key(s);if(!k)continue;if(idxKeys.has(k)){let hit=idxPattern(k).exec(s);check(hit&&+hit[2]<doc.items.length,"Malformed indexed tag");let i=+hit[2];if(!indexed.has(i))indexed.set(i,[]);indexed.get(i).push(s);if(["GYO_BOOKREF","GYO_QORD"].includes(k))safety.push(k);}
 else if(globalKeys.has(k))globals.push(s);
 else if(k==="GYO_TEACHER_PAGE"){let a=s.trim().split(/\s+/);teacher[+a[1]]=+a[2]}
 else if(["GYO_EXAM","GYO_EXAM_START","GYO_ANSWERS"].includes(k))safety.push(k);
 else fail("Unrecognized metadata cannot be remapped: "+k)
 }
 return {doc,m,indexed,globals,safety,teacher}
}
function safePages(ctx,pages){check(Array.isArray(pages)&&pages.length>0&&pages.every(p=>Number.isInteger(p)&&p>=0&&p<ctx.doc.pages)&&new Set(pages).size===pages.length,"Invalid page selection");
 let selected=new Set(pages),groups=new Map();
 for(let {a,b} of flowSpans(ctx.doc).values()){if(!pages.some(p=>p>=a&&p<=b))continue;let start=pages.indexOf(a);check(start>=0&&Array.from({length:b-a+1},(_,i)=>pages[start+i]===a+i).every(Boolean),'이어지는 본문의 모든 쪽을 순서대로 선택하세요. 일부만 복제·삭제·이동할 수 없습니다.');}
 for(let e of ctx.doc.items)if(e.group>0){if(!groups.has(e.group))groups.set(e.group,new Set());groups.get(e.group).add(e.page)}
 let notePages=new Map();for(let e of ctx.doc.items)if(!e.kind&&!e.type)for(let ch of e.text){let id=ch.charCodeAt(0)-0xe000;if(ctx.m.notes[id]){if(!notePages.has(id))notePages.set(id,new Set());notePages.get(id).add(e.page)}}for(let [id,s] of notePages)if([...s].some(p=>selected.has(p))&&[...s].some(p=>!selected.has(p)))fail("Selection cuts a shared note anchor");for(let [g,s]of groups){if(s.size<2)continue;let a=Math.min(...s),b=Math.max(...s);if(!pages.some(p=>p>=a&&p<=b))continue;let start=pages.indexOf(a);check(start>=0&&Array.from({length:b-a+1},(_,i)=>pages[start+i]===a+i).every(Boolean),'이어지는 그룹·표·대화의 모든 쪽을 순서대로 선택하세요. 일부만 복제·삭제·이동할 수 없습니다.');}
 for(let e of ctx.doc.items){if(!selected.has(e.page))continue;check(!/^flow:(?:continued|list)/.test(e.data??""),"Continued flow requires native page operation")}
 for(let s of ctx.indexed.values())for(let line of s)if(key(line)==="GYO_BLOCK"&&/\s+1\s+(?:\d+\.?\d*|-?\d+)\s+-?\d/.test(line.trim().replace(/^\S+\s+\d+\s+-?\d+/,"")))fail("Continued block requires native operation");
 return selected;
}
function pickBand(map,pg,opening){return map["1:"+pg]??(opening?map["0:1"]:null)??map["0:"+(pg%2?2:3)]??map["0:0"]??null}
function assemble(base,segments,{allowTeacher=true,preserveVisible=false,nativeImport=false}={}){
 let refs=new Map();for(let {ctx} of segments)refs.set(ctx.doc,ctx);
 check([...refs.values()].every(c=>!c.safety.length),"Exam/answer/numbered reference metadata requires native page operation");
 check(nativeImport||[...refs.values()].every(c=>c.m.folio===base.m.folio),"Folio defaults differ across source and destination");
 check(nativeImport||[...refs.values()].every(c=>c.globals.map(s=>s.trim()).join("\n")===base.globals.map(s=>s.trim()).join("\n")),"Global styles differ: use native template import");
 let total=segments.reduce((n,s)=>n+s.pages.length,0);check(total>=1&&total<=2000,"Page limit");
 let m={...readDocumentMeta({pages:total,items:[],tail:"\n"}),layout:structuredClone(base.m.layout),folio:base.m.folio,masters:Object.fromEntries(Object.entries(base.m.masters).filter(([k])=>k.startsWith("0:"))),footers:Object.fromEntries(Object.entries(base.m.footers).filter(([k])=>k.startsWith("0:"))),other:[...base.globals]};
 let items=[],images=[],imgMap=new Map(),nextGroup=0,nextNote=0,usedNotes=new Set(),unowned=new Set(),pg=0;
 // Reserve private-use code points not owned by a note in source.
 for(let c of refs.values())for(let e of c.doc.items)if(!e.kind&&!e.type)for(let ch of e.text){let id=ch.charCodeAt(0)-0xe000;if(id>0&&id<=0x18ff&&!c.m.notes[id])unowned.add(id)}
 for(let seg of segments){let c=seg.ctx,pages=safePages(c,seg.pages),mapPg=new Map(seg.pages.map((p,i)=>[p,pg+i])),group=new Map(),notes=new Map(),stories=new Map();
  for(let old of seg.pages){let n=mapPg.get(old),p=c.m.sheets[old]??c.m.layout;if(JSON.stringify(p)!==JSON.stringify(m.layout))m.sheets[n]=structuredClone(p);
   const opening=c.doc.items.some(e=>e.page===old&&!e.kind&&!e.type&&e.data==="heading:h1");
   // Explicit local copies guarantee the source visible bands, even when
   // imported onto a different odd/even page or destination style.
   for(let [kind,map] of [["master",c.m.masters],["footer",c.m.footers]]){let explicit=preserveVisible||c!==base;let b=explicit?pickBand(map,old,opening):map["1:"+old];if(b)setBand(m,kind,{local:1,id:n,align:b.align,folio:b.folio??1,text:b.text});else if(explicit&&Object.keys(kind==="master"?m.masters:m.footers).some(k=>k.startsWith("0:")))setBand(m,kind,{local:1,id:n,align:0,folio:1,text:""})}
   if(old in c.teacher){check(allowTeacher,"Teacher page cannot be exported to unrestricted template");m.other.push("GYO_TEACHER_PAGE "+n+" "+c.teacher[old]+"\n")}
  }
  for(let [oldIndex,e] of c.doc.items.entries()){if(!pages.has(e.page))continue;let x={...e,page:mapPg.get(e.page),raw:undefined,original:undefined};
   if(e.group>0){if(!group.has(e.group))group.set(e.group,++nextGroup);x.group=group.get(e.group)}
   if(e.kind===0&&storyTag.test(e.data??'')&&(seg.copy||c!==base)){if(!stories.has(e.data))stories.set(e.data,'webflow:v1:'+crypto.randomUUID());x.data=stories.get(e.data)}
   if(e.kind===5){check(/^[1-9]\d*$/.test(e.data??"")&&c.doc.images?.[+e.data-1],"Unknown image reference");let im=c.doc.images[+e.data-1];if(!imgMap.has(im)){images.push(im);imgMap.set(im,images.length)}x.data=String(imgMap.get(im))}
   if(!e.kind&&!e.type)x.text=[...e.text].map(ch=>{let id=ch.charCodeAt(0)-0xe000,n=c.m.notes[id];if(!n)return ch;if(!notes.has(id)){do{nextNote++}while(unowned.has(nextNote)||usedNotes.has(nextNote));check(nextNote<=0x18ff,"Note ID limit");usedNotes.add(nextNote);notes.set(id,nextNote);m.notes[nextNote]={...n,id:nextNote}}return String.fromCharCode(0xe000+notes.get(id))}).join("");
   const at=items.length;items.push(x);for(let line of c.indexed.get(oldIndex)??[]){let k=key(line);m.other.push(line.replace(idxPattern(k),(_a,p)=>p+at))}
  }pg+=seg.pages.length;
 }
 check(items.length<=100000&&images.length<=5000&&nextGroup<=2e9,"Object/image/group limit");
 let out={...base.doc,pages:total,items,images,trailer:new Uint8Array(),originalImageCount:-1,originalCount:-1,originalPages:-1,originalBytes:undefined};
 out.tail=serializeDocumentMeta(out,m);return {doc:out,model:m};
}
const sequence=n=>Array.from({length:n},(_,i)=>i);
export function duplicatePages(doc,pages,count=1){let c=inspect(doc);check(Number.isInteger(count)&&count>=1&&count<=20,"Copy count 1–20");safePages(c,pages);check(pages.every((p,i)=>i===0||p===pages[i-1]+1),"Copy range must be continuous");let at=pages.at(-1)+1,all=sequence(doc.pages),segments=[];if(at>0)segments.push({ctx:c,pages:all.slice(0,at)});for(let k=0;k<count;k++)segments.push({ctx:c,pages,copy:true});if(at<doc.pages)segments.push({ctx:c,pages:all.slice(at)});return assemble(c,segments)}
export function reorderPages(doc,order){let c=inspect(doc);check(order.length===doc.pages,"Reorder must retain all pages");safePages(c,order);return assemble(c,[{ctx:c,pages:order}])}
export function deletePages(doc,pages){let c=inspect(doc),rem=safePages(c,pages),keep=sequence(doc.pages).filter(p=>!rem.has(p));check(keep.length,"Keep at least one page");return assemble(c,[{ctx:c,pages:keep}])}
export function exportPagePack(doc,pages){let c=inspect(doc);safePages(c,pages);check(![...c.indexed.values()].flat().some(s=>key(s)==="GYO_QANSWER"),"Answer-bearing document requires native template export");return assemble(c,[{ctx:c,pages}],{allowTeacher:false,preserveVisible:true})}
export function importPagePack(dest,src,afterPage,{nativeImport=false}={}){let d=inspect(dest),s=inspect(src);check(Number.isInteger(afterPage)&&afterPage>=-1&&afterPage<dest.pages,"Invalid insertion position");let all=sequence(dest.pages),at=afterPage+1,segments=[];if(at)segments.push({ctx:d,pages:all.slice(0,at)});segments.push({ctx:s,pages:sequence(src.pages),copy:true});if(at<dest.pages)segments.push({ctx:d,pages:all.slice(at)});return assemble(d,segments,{nativeImport})}

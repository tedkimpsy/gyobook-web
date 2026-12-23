import {blank,makeItem,openGyo,serializeGyo,itemBlock,itemMeta,layout} from './gyo.mjs';
import {assembleExam} from './exam-interleaves.mjs';
import {examChoiceText,examChoicePosition} from './exam.mjs';
import {mixedExamParts,examShadow,examOptions,modeOf,teacher,splitExam,combineExam} from './exam-layout.mjs';
const mm=25.4/72,pad=2.5,gap=10*1.7*mm,assert=(x,m)=>{if(!x)throw Error(m)};
const clone=e=>makeItem({...e,raw:undefined,original:undefined});
export const lineHeight=(e,n)=>(1.1+Math.max(0,n-1)*e.step)*e.pt*mm;
function lines(e,measure){const a=measure(e);assert(Array.isArray(a)&&a.length>0&&a.every(x=>typeof x==='string'),'문항 줄바꿈 계산 실패');return a}
function need(e,measure){return lineHeight(e,lines(e,measure).length)}
export function fitQuestion(parts,id,width,measure){
 let v=parts.map(clone),tail=v.length-5;
 function area(e,x,y,w){assert(w>=.75,'문항 너비 부족');Object.assign(e,{x,y,w});e.h=Math.max(1,need(e,measure)+.28);return y+e.h}
 function edge(e,x,y,w,h=0){assert(w>=-1e-3&&h>=-1e-3,'문항 도형 크기 오류');Object.assign(e,{x,y,w,h})}
 if(id<=46){
  let y=area(v[0],0,0,width)+6.1,i=1;
  if(id===41){for(;i<tail;i++)y=area(v[i],pad,y,width-pad)+(i+1<tail?1.7:0)}
  else if(id===42){let split=width*.5;let a=area(v[i++],pad,y,split-pad),b=area(v[i++],split+pad,y,split-pad);y=Math.max(a,b)}
  else if(id===43)y=area(v[i++],0,y,width);
  else for(;i<tail;i++){y+=7.25;edge(v[i],0,y,width)}
  y+=gap;let b=area(v[tail+1],pad,y+pad,width-2*pad);b=area(v[tail+2],pad,b+1.7,width-2*pad);b=area(v[tail+3],pad,b+gap,width-2*pad);b=area(v[tail+4],pad,b+1.7,width-2*pad);edge(v[tail],0,y,width,b-y+pad);return v
 }
 // Native rich_question.h: role ordered independent of physical array order.
 const q=v.slice().sort((a,b)=>{let rank=e=>e.idx===610?0:e.idx>=611&&e.idx<=615?tail+e.idx-611:1+e.idx-620;return rank(a)-rank(b)});
 let i=0,y=0;const hang=4.9,inset=2.85,take=k=>{let e=q[i++];assert(e?.kind===k,'문항 구성 역할 오류');return e};
 function part(x,y,w,hanging=hang){let marker=take(0),value=take(0);return Math.max(area(marker,x,y,hanging-.4),area(value,x+hanging,y,w-hanging))}
 let stem=take(0),ordinal=take(0),left=ordinal.text.length>4?11:7.1;let ordEnd=area(ordinal,0,0,left-.5);y=Math.max(ordEnd,area(stem,left,0,width-left))+2.3;
 function box(rows){let tl=take(3),tr=take(3),l=take(3),r=take(3),b=take(3),label=take(0),name=Math.min(width*.56,Math.max(15.5,4+label.text.length*3.1)),start=y+2.45,captionEnd=area(label,(width-name)/2,y-.15,name),end=Math.max(y+5.75,captionEnd+.9);if(!rows)end=area(take(0),inset,end,width-2*inset);else for(let j=0;j<rows;j++)end=part(inset,end,width-2*inset)+(j+1<rows?.72:0);let base=end+2.65;edge(tl,0,start,(width-name)*.5);edge(tr,(width+name)*.5,start,(width-name)*.5);edge(l,0,start,0,base-start);edge(r,width,start,0,base-start);edge(b,0,base,width);y=base+2.55}
 function choices(){let half=(width-4.5)*.5,side=half>=22;for(let j=0;j<5&&side;j++)side=lines({...q[i+j*2+1],w:half-hang},measure).length===1;if(side)for(let j=0;j<5;j+=2){let u=part(0,y,half);if(j+1<5)u=Math.max(u,part(half+4.5,y,half));y=u+1.25}else for(let j=0;j<5;j++)y=part(0,y,width)+1.25}
 function shortLine(){edge(take(3),3,y+6.1,width-6);y+=8.4}
 switch(id){
 case 130:box(0);choices();break;
 case 131:box(5);y=area(take(0),0,y,width)+1.55;choices();break;
 case 132:choices();break;
 case 133:if(v.length===29){let g=Math.min(38,Math.max(15,width*.26)),a=(width-g)*.39,b=a+g;let lh=area(take(0),0,y,a),rh=area(take(0),b,y,width-b);y=Math.max(lh,rh)+1.1;edge(take(3),0,y,width);y+=3;for(let j=0;j<3;j++){let u=part(0,y,a),s=part(b,y,width-b),h=Math.max(u,s)-y;for(let x of [a+.2,b-4.2]){let dot=take(0),bottom=area(dot,x,y,4);dot.y+=Math.max(0,(h-dot.h)/2);u=Math.max(u,bottom)}y=Math.max(u,s)+3.6}edge(take(3),0,y-.85,width);break}else{let g=5.3,w=(width-g)*.5,lh=area(take(0),0,y,w),rh=area(take(0),w+g,y,w);y=Math.max(lh,rh)+1;edge(take(3),0,y,width);y+=2;for(let j=0;j<3;j++)y=Math.max(part(0,y,w),part(w+g,y,w))+1.5;shortLine();break}
 case 134:box(4);if(v.length===22){shortLine();break} {let g=width*.11,w=(width-3*g)/4;for(let j=0;j<4;j++){let start=j*(g+w);edge(take(1),start,y,w,8.8);if(j<3){let a=take(0);area(a,start+w,y,g);a.y+=(8.8-a.h)*.5}}y+=11.3;edge(take(3),0,y,width)}break;
 case 136:case 137:box(0);{let room=id===136?12:17;for(let j=0;j<4;j++){let z=part(0,y,width-room-2);if(id===136)edge(take(3),width-room,z-.25,room);else z=Math.max(z,area(take(0),width-room,y,room));y=z+2.4}}break;
 case 138:box(0);for(let j=0;j<4;j++)y=part(0,y,width)+1.4;shortLine();break;
 case 139:box(0);for(let j=0;j<2;j++){y=area(take(0),0,y,width)+.5;shortLine()}break;
 case 135:{let edges=[0,.44,.72,1],j0=i;for(let j=0;j<8;j++)take(3);let first=y;for(let r=0;r<3;r++){edge(q[j0+r],0,y,width);let bottom=y;for(let j=0;j<3;j++)bottom=Math.max(bottom,area(take(0),edges[j]*width+.8,y+1.55,(edges[j+1]-edges[j])*width-1.6));y=bottom+1.42}edge(q[j0+3],0,y,width);for(let j=0;j<4;j++)edge(q[j0+4+j],edges[j]*width,first,0,y-first);y+=1.7;shortLine();break}
 default:throw Error('지원하지 않는 문항 유형')
 }
 assert(i===tail,'문항 구성 수 오류');
 let frame=take(1),ah=take(0),a=take(0),eh=take(0),e=take(0);y+=2.4;let w=width-5,bot=area(ah,2.5,y+2.5,w);bot=area(a,2.5,bot+1.2,w);bot=area(eh,2.5,bot+2.6,w);bot=area(e,2.5,bot+1.2,w);edge(frame,0,y,width,bot-y+2.5);assert(i===v.length,'문항 역할 불일치');return v
}
function groups(d){const c=examOptions(d).columns,map=new Map();for(let [i,e] of d.items.entries()){let key=e.page+':'+e.group;if(!map.has(key))map.set(key,{parts:[],index:[],page:e.page,group:e.group});let m=map.get(key);m.parts.push(e);m.index.push(i);if(e.idx===610){m.stem=e;m.kind=Math.abs(itemBlock(d,i));m.i=i;m.col=c===1?0:Math.floor((e.x-14)/95);m.gap=Number(itemMeta(d,i,'GYO_BLOCK').trim().split(/\s+/)[5])}}return [...map.values()].sort((a,b)=>a.page-b.page||a.col-b.col||a.stem.y-b.stem.y||a.stem.x-b.stem.x)}
export function examHeadings(opts,page,measure){
 let meta=makeItem({page,x:14,y:7.7,w:182,h:4.15,pt:8.7,step:1.2,fg:0x49545c,text:opts.metadata}),title=makeItem({page,x:14,y:13.5,w:182,h:9,pt:17.3,step:1.2,bold:1,fg:0x202326,text:opts.title});
 function fit(e,room,min){let original=e.pt;for(let pt=original;pt>min-.5;pt-=.5){e.pt=Math.max(min,pt);let l=lines(e,measure),h=lineHeight(e,l.length)+.35;if(h<=room+.001){e.h=h;if(l.length>1)e.text=l.join('\n');return true}}e.pt=original;return false}
 if(meta.text&&lines(meta,measure).length>1&&fit(meta,7.1,7.5))meta.y=12.5-meta.h;
 if(lines(title,measure).length>1)fit(title,10.9,11);
 assert(need(title,measure)<=title.h+.01&&(!meta.text||need(meta,measure)<=meta.h+.01),'시험지 제목 또는 설명이 머리말 영역을 벗어났습니다.');
 return [...(meta.text?[meta]:[]),title,makeItem({page,kind:3,x:14,y:25.4,w:182,h:0,stroke:.7,fg:0x222426})]
}
export function layoutPortableExam(d,opts,measure){let m=mixedExamParts(d);if(m){examShadow(d,{draft:true});let n=assembleExam(m.seq.map(b=>b.pages?{doc:layoutPortableExam(m.slice(b.pages),opts,measure)}:b),{...opts,placement:m.opts.placement},m.folio);examShadow(n);return n}let b=splitExam(d);if(b.extra)return combineExam(b.prefix,layoutPortableExam(b.suffix,opts,measure),b.opts.start,b.teacherPages,b.opts.placement,b.folio);
 examShadow(d,{draft:true});assert([1,2].includes(opts.columns)&&typeof opts.title==='string'&&opts.title.trim()&&opts.title.length<=68&&typeof opts.metadata==='string'&&opts.metadata.length<=110&&!/[\x00-\x1f\x7f]/.test(opts.title+opts.metadata),'시험지 설정 오류');
 examHeadings(opts,0,measure);let out=blank();out.pages=1;out.tail='\nGYO_FOLIO 1\nGYO_EXAM '+opts.columns+' '+JSON.stringify(opts.title)+' '+JSON.stringify(opts.metadata)+'\nGYO_LAYOUT 14 14 30.5 22 6 8 '+opts.columns+'\n';
 let col=0,pg=0,y=30.5,width=opts.columns===1?182:87,group=0;
 for(let g of groups(d)){let legacy=!g.parts.some(e=>e.idx===620),mode=modeOf(d,g.index.find(i=>d.items[i].idx===611)),parts=g.parts.map(clone);if(legacy)parts[0].text=parts[0].text.replace(/^\d{2} {3}/,'');parts=fitQuestion(parts,g.kind,width-(legacy?7:0),measure);
  for(let e of parts){if(teacher(e)&&mode!==1)e.x=e.y=e.w=e.h=0;else if(legacy)e.x+=7}
  let vis=parts.filter(e=>!teacher(e)||mode===1);let left=legacy?0:Math.min(...vis.map(e=>e.x)),top=Math.min(...vis.map(e=>e.y)),right=Math.max(...vis.map(e=>e.x+e.w)),bottom=Math.max(...vis.map(e=>e.y+Math.max(e.h,e.kind===0&&e.text?need(e,measure):0))),height=bottom-top;
  assert(height>0&&height<=244.5+.001&&right-left<=width+.001,'한 단에 문항이 들어가지 않습니다.');if(y+height>275+.001){y=30.5;if(++col>=opts.columns){col=0;pg++;out.pages++}}
  assert(out.pages<=2000&&out.items.length+parts.length<100000,'시험지 한도 초과');group++;
  for(let e of parts){e.page=pg;e.group=group;if(teacher(e)&&mode!==1){e.x=14+col*95;e.y=y}else{e.x+=14+col*95-left;e.y+=y-top}let n=out.items.length;out.items.push(e);out.tail+='GYO_BLOCK '+n+' '+g.kind+' 0 '+width+' '+g.gap+'\n';if(teacher(e)&&mode)out.tail+='GYO_QANSWER '+n+' '+mode+'\n'}
  y+=height+(g.gap>=0?g.gap:6)
 }
 let result=openGyo(serializeGyo(out));examShadow(result);return result
}
export function projectPortableExam(d,mode,measure,sourceOffset=0){
 const m=mixedExamParts(d);if(m){examShadow(d);let pp=new Map(),ordinary=new Map(m.seq.filter(b=>!b.pages).map(b=>[b.pg,b])),kid=mode==='student'||mode==='key'||mode==='document'&&m.opts.placement===2,keep=[];for(let pg=0;pg<d.pages;pg++){let o=ordinary.get(pg);if(o?.teacher&&kid)continue;pp.set(pg,keep.length);keep.push(pg)}
  let ref=i=>i<m.qpages.length?pp.get(m.qpages[i]):keep.length+i-m.qpages.length;
  let q=projectPortableExam(m.base,mode,measure,ref);if(mode==='key'){if(!m.folio)q.tail=q.tail.replace('GYO_FOLIO 1\n','');return openGyo(serializeGyo(q))}
  const result=blank();result.pages=keep.length+q.pages-m.qpages.length;result.tail='\n'+(m.folio?'GYO_FOLIO 1\n':'')+'GYO_LAYOUT 19 19 25 25 4 8 1\n';
  for(let pg of keep){let o=ordinary.get(pg);if(!o)continue;for(let e of o.items){assert(!e.text||need(e,measure)<=e.h+.001,'설명 쪽의 문단이 아래쪽을 벗어났습니다.');result.items.push(makeItem({...clone(e),page:pp.get(pg)}))}}
  for(let e of q.items)result.items.push(makeItem({...clone(e),page:ref(e.page)}));for(let i=0;i<q.pages;i++){let l=layout(q,i);result.tail+='GYO_SHEET '+ref(i)+' '+[l.left,l.right,l.top,l.bottom,l.gap,l.gutter,l.columns].join(' ')+'\n'}
  return openGyo(serializeGyo(result))
 }
 const refPage=i=>typeof sourceOffset==='function'?sourceOffset(i):i+sourceOffset;
 let bundle=splitExam(d);if(bundle.extra){
  if(mode==='key'||!bundle.opts.start){let offset=bundle.opts.start;if(mode==='key')offset-=[...bundle.teacherPages.values()].filter(Boolean).length;let out=projectPortableExam(bundle.suffix,mode,measure,offset);if(bundle.opts.start&&!bundle.folio){out.tail=out.tail.replace('GYO_FOLIO 1\n','');return openGyo(serializeGyo(out))}return out;}
  for(let e of bundle.prefix)assert(!e.text||need(e,measure)<=e.h+.001,'시험지 앞 일반 쪽의 텍스트 높이를 확인하세요.');let keep=[],map=new Map();for(let pg=0;pg<bundle.opts.start;pg++)if(!((mode==='student'||mode==='document'&&bundle.opts.placement===2)&&bundle.teacherPages.get(pg))){map.set(pg,keep.length);keep.push(pg)}
  let out=projectPortableExam(bundle.suffix,mode,measure,keep.length);let result=blank();result.pages=keep.length+out.pages;result.tail='\n'+(bundle.folio?'GYO_FOLIO 1\n':'')+'GYO_LAYOUT 19 19 25 25 4 8 1\n';
  result.items=[...bundle.prefix.filter(e=>map.has(e.page)).map(e=>makeItem({...e,page:map.get(e.page),raw:undefined,original:undefined})),...out.items.map(e=>makeItem({...e,page:e.page+keep.length,raw:undefined,original:undefined}))];
  for(let i=0;i<out.pages;i++){let l=layout(out,i);result.tail+='GYO_SHEET '+(i+keep.length)+' '+[l.left,l.right,l.top,l.bottom,l.gap,l.gutter,l.columns].join(' ')+'\n'}
  return openGyo(serializeGyo(result))
 }

 assert(['student','teacher','key','document'].includes(mode),'시험지 출력 형식 오류');examShadow(d);
 let opts=examOptions(d),gs=groups(d),out=blank(),body=mode!=='key',start=body?d.pages:0;
 out.pages=start;out.tail='\nGYO_FOLIO 1\nGYO_LAYOUT '+(body?'14 14 30.5 22 6 8 '+opts.columns:'20 20 25 23 6 8 1')+'\n';
 const clean=(e,block=0)=>makeItem({...clone(e),text:examChoiceText(e,block),data:'',group:0,type:0,idx:0});
 function push(e){assert(out.items.length<100000,'PDF 요소 한도 초과');out.items.push(e)}
 function gen(e){push(makeItem(e))}
 let cuts=new Map(),keys=[];
 for(let [i,g] of gs.entries()){let rend=mode==='student'?'omit':mode==='key'||mode==='teacher'?'end':modeOf(d,g.index.find(i=>d.items[i].idx===611))===1?'inline':modeOf(d,g.index.find(i=>d.items[i].idx===611))===2?'end':'omit';g.ordinal=i+1;g.render=rend;if(rend==='end')keys.push(g);
  if(rend!=='inline'){let frame=g.parts.find(e=>e.idx===611);if(frame.h>.01&&frame.x>=14+g.col*95-.01&&frame.x+frame.w<=14+g.col*95+(opts.columns===1?182:87)+.01&&frame.y>=30.49&&frame.y+frame.h<=275.01){let k=g.page+':'+g.col;if(!cuts.has(k))cuts.set(k,[]);cuts.get(k).push([frame.y,frame.y+frame.h])}}
 }
 if(body){
  for(let pg=0;pg<d.pages;pg++){
   for(let e of examHeadings(opts,pg,measure))push(e);
  }
  // Compact only if the cut cannot intersect ANY retained visible geometry.
  const safe=new Map();for(let [k,a] of cuts){let [page,col]=k.split(':').map(Number),left=14+col*95,right=left+(opts.columns===1?182:87),visible=gs.filter(g=>g.page===page).flatMap(g=>g.parts.filter(e=>!teacher(e)||g.render==='inline'));
   safe.set(k,!visible.some(e=>{if(e.x>right+.005||e.x+e.w<left-.005||e.y>=275-.005||e.y+e.h<a[0][0]-.01)return false;return e.x<left-.01||e.x+e.w>right+.01||e.y<30.49||e.y+e.h>275.01||a.some(([t,b])=>e.y+e.h>t+.01&&e.y<b-.01)}))
  }
  const shifted=(e,g)=>{let k=g.page+':'+g.col,a=cuts.get(k);return a&&safe.get(k)?a.reduce((n,[t,b])=>n+(e.y+.01>=b?b-t:0),0):0}
  for(let g of gs){let explicit=g.parts.find(e=>e.idx===620),stem=g.stem,n=explicit?clean(explicit):makeItem({page:g.page,x:14+g.col*95,y:stem.y,w:6.15,h:6,pt:stem.pt,step:stem.step,bold:1,fg:stem.fg});n.text=g.ordinal+'.';n.h=Math.max(4,n.h);n.y-=shifted(n,g);push(n)}
  for(let g of gs)for(let [j,e] of g.parts.entries())if(e.idx!==620&&(!teacher(e)||g.render==='inline')){let x=clean(g.kind===42?examChoicePosition(d,g.index[j],e):e,g.kind);x.y-=shifted(e,g);push(x)}
 }
 if(!keys.length){assert(body,'정답·해설 없음');return openGyo(serializeGyo(out))}
 let pg=-1,y=25,width=170,refs=new Map(),boxes=mode==='document';
 const text=(s,pt=10.5,bold=0)=>makeItem({page:pg,x:20,y:0,w:width,h:0,pt,step:1.5,bold,text:s});
 function place(e){e.page=pg;e.y=y;e.h=need(e,measure)+.5;y+=e.h;assert(y<=274.005,'정답·해설이 출력 영역을 벗어났습니다.');push(e)}
 function next(){pg=out.pages++;assert(out.pages<=2000,'정답지 쪽수 한도');if(body)out.tail+='GYO_SHEET '+pg+' 20 20 25 23 6 8 1\n';y=25;place(text(pg===start?'정답과 해설':'정답과 해설 (계속)',17,1));y+=7}
 function flowText(e,label){let rows=lines(e,measure),heading=text(label,10,1);if(y+need(heading,measure)+lineHeight(e,1)+3>274)next();let first=pg;place(heading);let row=0;while(row<rows.length){let count=0;while(row+count<rows.length&&y+lineHeight(e,count+1)+.8<=274)count++;if(!count){next();place(text(label+' (계속)',10,1));continue}let f=makeItem({...e,text:rows.slice(row,row+count).join('\n')});assert(y+need(f,measure)+.5<=274.005,'정답·해설 줄배치 실패');place(f);row+=count;if(row<rows.length){next();place(text(label+' (계속)',10,1))}}return first}
 next();
 for(let g of keys){let title=g.stem.text.split(/\r?\n/)[0],heading=text(g.ordinal+'. '+title+'  ('+(refPage(g.page)+1)+'쪽)',11.5,1),copy=role=>{let x=g.parts.find(e=>e.idx===role);return makeItem({...text(x.text),bold:x.bold,fg:x.fg})},answer=copy(613),explain=copy(615),ah=text('정답',10,1),eh=text('해설',10,1);
  if(boxes)for(let e of [answer,explain,ah,eh]){e.x+=3;e.w-=6}
  let all=[heading,ah,answer,eh,explain].reduce((s,e)=>s+need(e,measure),boxes?23:16),want=all<=227?all:need(heading,measure)+need(ah,measure)+lineHeight(answer,1)+4;
  if(y+want>274)next();assert(y+need(heading,measure)+.5<=274,'문항 제목이 너무 깁니다.');place(heading);y+=2;
  let explainPage=pg;if(y+all<=274){let surface;if(boxes){surface=clean(g.parts.find(e=>e.idx===611));Object.assign(surface,{page:pg,x:20,y,w:170,h:0});push(surface);y+=3}place(ah);place(answer);y+=2;place(eh);place(explain);if(surface){surface.h=y-surface.y+3;y+=3}y+=6}
  else{flowText(answer,'정답');y+=2;explainPage=flowText(explain,'해설');y+=6}
  if(!refs.has(g.page))refs.set(g.page,[]);refs.get(g.page).push([g.ordinal,explainPage,pg])
 }
 if(body)for(let [page,x] of refs){let note=makeItem({page,x:14,w:182,h:0,y:0,pt:9,step:1.5,align:2,fg:0x37645b,text:x.map(([n,a,b])=>n+'번 해설 '+(refPage(a)+1)+(a===b?'':'–'+(refPage(b)+1))+'쪽').join('   ·   ')});note.h=need(note,measure)+.5;note.y=275-note.h;if(note.y>=30.5&&!out.items.some(e=>e.page===page&&e.y+e.h>note.y-1&&e.y<276&&e.w>0))push(note)}
 return openGyo(serializeGyo(out))
}

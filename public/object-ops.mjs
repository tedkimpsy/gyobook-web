import {tailInfo,dimensions,itemBlock,newGroup} from './gyo.mjs';
const fail=m=>{throw Error(m)},clone=structuredClone;
const indexed=new Set(['GYO_GENOGRAM','GYO_SPARK_CELL','GYO_FILL_COLUMN','GYO_QORD','GYO_QANSWER','GYO_KWORD','GYO_SIZED','GYO_ROLE','GYO_TYPO','GYO_FONT','GYO_COLUMN_END','GYO_CELL','GYO_BLOCK','GYO_GAP','GYO_TEXT','GYO_TEXT2','GYO_BOOKREF']);
const global=new Set(['GYO_SKIN','GYO_MASTER','GYO_DESIGN','GYO_FOOTER','GYO_TEACHER_PAGE','GYO_NOTE','GYO_ANSWERS','GYO_EXAM_START','GYO_EXAM','GYO_STYLE','GYO_FOLIO','GYO_LAYOUT','GYO_LAYOUT_H','GYO_SHEET','GYO_SHEET_H','GYO_GRID']);
const protectedKeys=['GYO_QANSWER','GYO_QORD','GYO_ROLE','GYO_BOOKREF','GYO_SPARK_CELL','GYO_GENOGRAM','GYO_FILL_COLUMN','GYO_COLUMN_END','GYO_CELL'];
const rows=d=>tailInfo(d.tail).rows;const indexLine=(r,i)=>r.id===i;
function itemRows(d,i){return d.meta.objectMap.get(i)??new Map();}
function setTail(d,rs){d.tail='\n'+rs.map(r=>r.line.endsWith('\n')?r.line:r.line+'\n').join('');d.meta=tailInfo(d.tail);return d;}
function teacherPage(d,page){return rows(d).some(r=>r.k==='GYO_TEACHER_PAGE'&&new RegExp('^GYO_TEACHER_PAGE\\s+'+page+'\\s+1(?:\\s|$)').test(r.line));}
// Archived V01–29 are native authored text/vector objects, sometimes with a
// preserved binary illustration. Native FreeParts flattens them after explicit
// consent. Do not reinterpret any semantic model or migrate unknown metadata.
function referenceGroup(d,i){
 const e=d.items[i],k=Math.abs(itemBlock(d,i)),custom=e?.data==='visual:custom:1';if(!e?.group||k<636||k>(custom?690:664)||k===680||(!custom&&[652,657].includes(k)))return false;
 if([...d.meta.keyMap.keys()].some(x=>!['GYO_FOLIO','GYO_LAYOUT','GYO_LAYOUT_H','GYO_SHEET','GYO_SHEET_H','GYO_BLOCK','GYO_FONT','GYO_TYPO','GYO_KWORD','GYO_SIZED','GYO_GAP'].includes(x)))return false;
 const ids=d.items.map((q,j)=>q.group===e.group?j:-1).filter(j=>j>=0);
 if(ids.length<2||(!custom&&!ids.some(j=>d.items[j].data==='visual:reference:1'||d.items[j].data==='visual:reference:2')))return false;
 // Native DiagramLabel explicitly changed every sibling to a negative
 // visual:custom:1 block. This is no longer an editable semantic data model.
 // Require homogeneous group, no image/unknown metadata, before flattening.
 if(custom&&ids.some(j=>d.items[j].data!=='visual:custom:1'||d.items[j].kind===5||itemBlock(d,j)!==-k))return false;
 return ids.every(j=>{const q=d.items[j];return q.page===e.page&&Math.abs(itemBlock(d,j))===k&&!q.type&&q.kind<=8&&![...itemRows(d,j).keys()].some(x=>!['GYO_BLOCK','GYO_FONT','GYO_TYPO','GYO_KWORD','GYO_SIZED','GYO_GAP'].includes(x))&&(q.kind===5?/^\d+$/.test(q.data)&&!!d.images[Number(q.data)-1]:(custom?q.data==='visual:custom:1':['visual:reference:1','visual:reference:2'].includes(q.data)))&&(!q.kind?!/[\uE001-\uF8FF]/.test(q.text):true)});
}
function editability(d,i,{detachVisual=false}={}){
 const e=d.items[i];if(!e)return '선택 개체 없음';
 if(teacherPage(d,e.page))return '교사용 전용 페이지는 보호됩니다.';
 if(e.type||e.kind===9||e.kind===10||protectedKeys.some(k=>itemRows(d,i).has(k)))return '데이터·주석·정답·검사 요소는 전용 편집이 필요합니다.';
 if(!e.kind&&[...e.text].some(c=>c.charCodeAt(0)>0xe000&&c.charCodeAt(0)<=0xf8ff))return '각주/미주 앵커가 있는 문단';
 if(e.idx>=610&&e.idx<=615&&e.data==='textbook:block:1')return '정답/해설 역할 보호';
 const k=itemBlock(d,i);
 if(detachVisual&&referenceGroup(d,i))return '';
 if(e.data?.startsWith('basic-shape:'))return k<=0?'':'본문 배치 개체';
 if(e.kind===5&&/^\d+$/.test(e.data))return k<=0?'':'본문 배치 그림';
 if(detachVisual&&Math.abs(k)>=636&&Math.abs(k)<=696&&![665,690,689,691,692,693,694,695,696].includes(Math.abs(k))&&['textbook:block:1','visual:approved:536'].includes(e.data)&&e.kind!==5)return '';
 if(k>0)return '자동 본문 블록은 자유 배치에서 분리하세요.';
 if(['textbook:block:1','visual:approved:536'].includes(e.data)&&k===-1)return ''; // manually detached static source identity
 if(e.data||k<-1&&k!==-31)return '구조화된 원본 데이터는 그대로 유지합니다.';
 if(e.kind===0&&e.idx===-3)return '본문 흐름 개체';
 return '';
}
export function canEdit(d,i,options={}){const reason=editability(d,i,options);return {enabled:!reason,reason};}
export function selection(d,ids,page,expand=true){
 if(!Array.isArray(ids)||!ids.length)fail('개체를 선택하세요.');
 const set=new Set(),seenGroups=new Set();
 for(const i of ids){if(!Number.isInteger(i)||!d.items[i]||d.items[i].page!==page)fail('같은 페이지의 개체만 선택할 수 있습니다.');const e=d.items[i];if(expand&&e.group>0){if(seenGroups.has(e.group))continue;seenGroups.add(e.group);for(let j=0;j<d.items.length;j++)if(d.items[j].group===e.group){if(d.items[j].page!==page)fail('여러 페이지에 걸친 그룹은 보호됩니다.');set.add(j);}}else set.add(i);}
 return [...set].sort((a,b)=>a-b);
}
function safe(d,ids,options={}){for(const i of ids){const r=editability(d,i,options);if(r)fail(r);}}
function freeIntent(d,ids){
 const set=new Set(ids),rs=rows(d).filter(r=>!(set.has(r.id)&&['GYO_BLOCK','GYO_SIZED','GYO_GAP'].includes(r.k)));
 for(const i of ids){const k=d.items[i].kind===5?-31:-1;rs.push({line:'GYO_BLOCK '+i+' '+k+' 0 0 -1\n'},{line:'GYO_SIZED '+i+'\n'});}
 return setTail(d,rs);
}
function result(doc,ids,provenance=[]){return {doc,selection:ids,provenance};}
export function group(d,ids,page){
 const ss=selection(d,ids,page,true);if(ss.length<2)fail('두 개 이상의 개체가 필요합니다.');safe(d,ss);if(units(d,ss).length<2)fail('먼저 기존 그룹을 해제하세요.');
 const g=newGroup(d);if(g>2000000000)fail('그룹 수 제한');const x=clone(d);for(const i of ss)x.items[i].group=g;freeIntent(x,ss);return result(x,ss);
}
export function ungroup(d,ids,page,{detachVisual=false}={}){
 const ss=selection(d,ids,page,true),g=d.items[ss[0]].group;if(g<=0||ss.some(i=>d.items[i].group!==g))fail('그룹 하나를 선택하세요.');
 safe(d,ss,{detachVisual});const archival=detachVisual&&referenceGroup(d,ss[0]);const x=clone(d),provenance=[];
 for(const i of ss){let e=x.items[i];provenance.push({index:i,group:e.group,sourceKind:itemBlock(d,i),idx:e.idx,type:e.type,data:e.data});e.group=0;if(archival){e.idx=0;e.type=0;if(e.kind!==5)e.data='';}}
 freeIntent(x,ss);return result(x,ss,provenance);
}
export function editPart(d,i,change,{measureText}={}){
 safe(d,[i]);const old=d.items[i];if(old.group)fail('개별 요소 편집 전 그룹 해제 필요');const x=clone(d),e=x.items[i];
 for(const k of Object.keys(change))if(!['x','y','w','h','fg','bg','stroke','pt','bold','align','text'].includes(k))fail('변경할 수 없는 원본 metadata');
 if('text'in change&&(typeof change.text!=='string'||change.text.length>20000||/[\uE001-\uF8FF]/.test(change.text)))fail('텍스트 또는 주석 앵커 형식 오류');
 if('text'in change&&(!e.kind)&&['GYO_TEXT','GYO_TEXT2'].some(k=>itemRows(d,i).has(k)))fail('서식 있는 문자의 span 편집은 호스트 전용');
 if('text'in change&&e.kind===8&&!validPath(change.text))fail('벡터 경로 형식 오류');
 if('text'in change&&e.kind!==0&&e.kind!==8)fail('이 개체는 텍스트/경로 편집 미지원');
 if(e.kind===5&&('w'in change||'h'in change))fail('그림은 비율 고정 크기 조정 사용');
 Object.assign(e,change);checkGeometry(x,e);if(e.kind===0&&measureText&&measureText(e)>Math.max(e.h+.3,measureText(old)))fail('텍스트 상자 높이를 늘리거나 글자 크기를 줄이세요.');freeIntent(x,[i]);return result(x,[i]);
}
function validPath(s){let a=s.trim().split(/\s+/),i=0,commands=0,live=false,drawn=false;while(i<a.length){let c=a[i++],n={M:2,L:2,C:6,Z:0}[c];if(n===undefined||++commands>256||i+n>a.length||c!=='M'&&!live)return false;if(c==='M')live=true;else if(c==='Z')live=false;else drawn=true;for(let j=0;j<n;j++)if(!/^\d+$/.test(a[i+j])||+a[i+j]>1000)return false;i+=n;}return drawn;}
export function checkGeometry(d,e){const p=dimensions(d,e.page);if(![e.x,e.y,e.w,e.h,e.pt,e.stroke].every(Number.isFinite)||e.x<0||e.y<0||([3,4].includes(e.kind)?e.w<0||e.h<0||e.w+e.h<=0:e.w<=0||e.h<0)||e.x+e.w>p.w+.001||e.y+e.h>p.h+.001||e.pt<5.25||e.pt>100||e.stroke<0||e.stroke>100||![e.fg,e.bg].every(c=>Number.isInteger(c)&&c>=-1&&c<=0xffffff))fail('페이지 경계 또는 개체 치수 오류');}
export function bounds(d,ids){let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;for(const i of ids){const e=d.items[i];l=Math.min(l,e.x);t=Math.min(t,e.y);r=Math.max(r,e.x+e.w);b=Math.max(b,e.y+e.h);}return {l,t,r,b,w:r-l,h:b-t};}
function units(d,ss){const map=new Map();for(const i of ss){let e=d.items[i],k=e.group>0?'g'+e.group:'i'+i;if(!map.has(k))map.set(k,[]);map.get(k).push(i);}return [...map.values()];}
function moveBy(d,ss,dx,dy){for(const i of ss){d.items[i].x+=dx;d.items[i].y+=dy;checkGeometry(d,d.items[i]);}}
export function moveSelection(d,ids,page,dx,dy){
 const ss=selection(d,ids,page);safe(d,ss);const b=bounds(d,ss),p=dimensions(d,page),x=clone(d);moveBy(x,ss,Math.max(-b.l,Math.min(p.w-b.r,dx)),Math.max(-b.t,Math.min(p.h-b.b,dy)));return result(x,ss);
}
// Transfer preserves source indices, native group identity and unanchored metadata.
export function transferSelection(d,ids,from,to,x,y){
 const ss=selection(d,ids,from);safe(d,ss);
 if(!Number.isInteger(to)||to<0||to>=d.pages||to===from)fail('이동할 다른 쪽을 선택하세요.');
 if(['GYO_NOTE','GYO_BOOKREF','GYO_EXAM','GYO_TEACHER_PAGE','GYO_GRID','GYO_MASTER','GYO_FOOTER'].some(k=>d.meta.keyMap.has(k)))fail('연결된 문서 구조에서는 쪽 간 개체 이동을 지원하지 않습니다.');
 if(rows(d).some(r=>!indexed.has(r.k)&&!global.has(r.k)))fail('알 수 없는 문서 정보가 있어 쪽 간 이동을 제한합니다.');
 if(ss.some(i=>{const e=d.items[i],image=e.kind===5&&/^\d+$/.test(e.data)&&!!d.images[Number(e.data)-1];return (e.kind===5&&!image)||e.kind>8||e.data&&!e.data.startsWith('basic-shape:')&&!image||itemBlock(d,i)>0||(!e.kind&&itemBlock(d,i)!==-1)||itemRows(d,i).has('GYO_GAP')}))fail('일반 자유 배치 그림·도형 또는 분리된 텍스트 상자만 다른 쪽으로 이동할 수 있습니다.');
 const b=bounds(d,ss),p=dimensions(d,to);if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x+b.w>p.w+.001||y+b.h>p.h+.001)fail('개체 전체가 대상 쪽 안에 들어가도록 놓으세요.');
 const o=clone(d);for(const i of ss){const e=o.items[i];e.page=to;e.x=x+(e.x-b.l);e.y=y+(e.y-b.t);checkGeometry(o,e)}return result(o,ss);
}
export function alignSelection(d,ids,page,mode){
 const ss=selection(d,ids,page);safe(d,ss);const us=units(d,ss);if(us.length<2)fail('서로 다른 두 개 이상의 개체/그룹 선택');const a=bounds(d,ss),x=clone(d);
 for(const u of us){let b=bounds(d,u),dx=0,dy=0;if(mode==='left')dx=a.l-b.l;else if(mode==='hcenter')dx=(a.l+a.r-b.l-b.r)/2;else if(mode==='right')dx=a.r-b.r;else if(mode==='top')dy=a.t-b.t;else if(mode==='vcenter')dy=(a.t+a.b-b.t-b.b)/2;else if(mode==='bottom')dy=a.b-b.b;else fail('지원하지 않는 정렬');moveBy(x,u,dx,dy);}return result(x,ss);
}
export function distributeSelection(d,ids,page,axis){
 const ss=selection(d,ids,page);safe(d,ss);if(!['x','y'].includes(axis))fail('잘못된 분배 방향');const horizontal=axis==='x',us=units(d,ss).map(u=>({u,b:bounds(d,u)}));if(us.length<3)fail('세 개 이상의 개체/그룹 선택');const low=horizontal?'l':'t',high=horizontal?'r':'b',size=horizontal?'w':'h';us.sort((a,b)=>a.b[low]-b.b[low]);const total=us.at(-1).b[high]-us[0].b[low],sum=us.reduce((s,u)=>s+u.b[size],0),gap=(total-sum)/(us.length-1);if(gap<0)fail('겹침을 제외하고 균등 배치할 공간이 부족합니다.');const x=clone(d);let pos=us[0].b[low];for(let {u,b}of us){moveBy(x,u,horizontal?pos-b.l:0,horizontal?0:pos-b.t);pos+=b[size]+gap;}return result(x,ss);
}
export function resizeSelection(d,ids,page,w,h,{uniform=true,measureText}={}){
 const ss=selection(d,ids,page);safe(d,ss);const b=bounds(d,ss);if(!(b.w>0&&b.h>0&&w>0&&h>0))fail('크기 오류');const sx=w/b.w,sy=h/b.h;
 if((uniform||ss.some(i=>d.items[i].kind===5))&&Math.abs(sx-sy)>1e-9)fail('비율 고정 크기 조정');
 if(ss.some(i=>!d.items[i].kind&&['GYO_TEXT','GYO_TEXT2'].some(k=>itemRows(d,i).has(k))))fail('혼합 서식 크기는 전용 편집');
 const x=clone(d);for(const i of ss){const e=x.items[i];e.x=b.l+(e.x-b.l)*sx;e.y=b.t+(e.y-b.t)*sy;e.w*=sx;e.h*=sy;if(!e.kind)e.pt*=Math.min(sx,sy);else e.stroke*=Math.min(sx,sy);checkGeometry(x,e);if(!e.kind&&measureText&&measureText(e)>Math.max(e.h+.3,measureText(d.items[i])*Math.min(sx,sy)+.3))fail('Text does not fit resized object.');}freeIntent(x,ss);return result(x,ss);
}
export function orderSelection(d,ids,page,mode){
 const ss=selection(d,ids,page);safe(d,ss);if(!['front','back'].includes(mode))fail('잘못된 순서');
 const rs=rows(d);for(const r of rs)if(!indexed.has(r.k)&&!global.has(r.k))fail('알 수 없는 metadata 순서 변경 제한: '+r.k);
 const selected=new Set(ss),others=d.items.map((_,i)=>i).filter(i=>!selected.has(i));const order=mode==='front'?[...others,...ss]:[...ss,...others],map=new Map(order.map((v,i)=>[v,i])),x=clone(d);x.items=order.map(i=>clone(d.items[i]));
 setTail(x,rs.map(r=>indexed.has(r.k)?{line:r.line.replace(r.k==='GYO_SPARK_CELL'?/^(GYO_SPARK_CELL\s+\d+\s+)\d+/:/^([^\s]+\s+)\d+/,(_,pre)=>pre+map.get(r.id))}:r));return result(x,ss.map(i=>map.get(i)));
}


// Native selection.h duplicate offset, in the bounded free-layout ordinary/basic-vector scope.
export function duplicateSelection(d,ids,page){
 const ss=selection(d,ids,page);safe(d,ss);if(['GYO_NOTE','GYO_BOOKREF','GYO_EXAM','GYO_TEACHER_PAGE'].some(k=>d.meta.keyMap.has(k)))fail('연결된 주석·참조·시험지 개체 복제는 전용 편집이 필요합니다.');
 const rs=rows(d);for(const r of rs)if(!indexed.has(r.k)&&!global.has(r.k))fail('알 수 없는 metadata의 복제 제한');
 if(ss.some(i=>d.items[i].kind===5||d.items[i].data&&!d.items[i].data.startsWith('basic-shape:')))fail('원본 그림/도해는 전용 복제 기능을 이용하세요.');
 const b=bounds(d,ss),dim=dimensions(d,page);let dx=Math.min(4,dim.w-b.r),dy=Math.min(5,dim.h-b.b);if(dx<.1&&dy<.1){dx=-Math.min(4,b.l);dy=-Math.min(5,b.t)}
 const out=clone(d),gs=new Map(),fresh=[],map=new Map();let gid=newGroup(d);
 for(const i of ss){let e=clone(d.items[i]);if(e.group){if(!gs.has(e.group))gs.set(e.group,gid++);e.group=gs.get(e.group)}else{e.type=0;e.idx=0;if(!e.data.startsWith('basic-shape:'))e.data=''}e.x+=dx;e.y+=dy;checkGeometry(out,e);let j=out.items.length;out.items.push(e);map.set(i,j);fresh.push(j)}
 let rr=[...rs];for(const r of rs)if(map.has(r.id)&&['GYO_FONT','GYO_TYPO','GYO_TEXT','GYO_TEXT2','GYO_KWORD'].includes(r.k))rr.push({line:r.line.replace(/^([^\s]+\s+)\d+/,(_,pre)=>pre+map.get(r.id))});
 setTail(out,rr);freeIntent(out,fresh);return result(out,fresh)
}
export function deleteSelection(d,ids,page){
 const ss=selection(d,ids,page);safe(d,ss);if(['GYO_NOTE','GYO_BOOKREF','GYO_EXAM','GYO_TEACHER_PAGE'].some(k=>d.meta.keyMap.has(k)))fail('연결된 주석·참조·시험지 개체 삭제는 전용 편집이 필요합니다.');
 const rs=rows(d);for(const r of rs)if(!indexed.has(r.k)&&!global.has(r.k))fail('알 수 없는 metadata의 삭제 제한');
 const picked=new Set(ss),map=new Map(),out=clone(d);out.items=d.items.filter((_,i)=>!picked.has(i)).map(e=>clone(e));let j=0;for(let i=0;i<d.items.length;i++)if(!picked.has(i))map.set(i,j++);
 setTail(out,rs.filter(r=>!indexed.has(r.k)||map.has(r.id)).map(r=>indexed.has(r.k)?{line:r.line.replace(r.k==='GYO_SPARK_CELL'?/^(GYO_SPARK_CELL\s+\d+\s+)\d+/:/^([^\s]+\s+)\d+/,(_,pre)=>pre+map.get(r.id))}:r));return result(out,[])
}

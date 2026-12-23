import {remapIndexedRecord,makeItem,newGroup,serializeGyo,openGyo,dimensions,layout} from './gyo.mjs';
const tag=/^web:table:1:(\d+):(\d+):(frame|text)$/;
export function tableFor(doc,index){
 let e=doc.items[index],m=e&&tag.exec(e.data);if(!m||!e.group)return null;
 let cells=new Map(),ids=[],rows=0,cols=0;
 for(let [i,x] of doc.items.entries()){if(x.group!==e.group||x.page!==e.page)continue;let n=tag.exec(x.data);if(!n)return null;let r=Number(n[1]),c=Number(n[2]),k=r+','+c;if(r>99||c>19)return null;let p=cells.get(k)||{};if(p[n[3]]!==undefined)return null;p[n[3]]=i;cells.set(k,p);ids.push(i);rows=Math.max(rows,r+1);cols=Math.max(cols,c+1)}
 if(!rows||!cols||cells.size!==rows*cols||[...cells.values()].some(p=>p.frame===undefined||p.text===undefined||doc.items[p.frame].kind!==1||doc.items[p.text].kind!==0))return null;
 let first=doc.items[cells.get('0,0').frame],last=doc.items[cells.get('0,'+(cols-1)).frame];
 const values=Array.from({length:rows},(_,r)=>Array.from({length:cols},(_,c)=>doc.items[cells.get(r+','+c).text].text));
 return{page:e.page,group:e.group,rows,cols,cells,ids,values,x:first.x,y:first.y,w:last.x+last.w-first.x,row:Number(m[1]),col:Number(m[2])}
}
export function makeTable(values,position,group,heights){
 let {page,x,y,w}=position,cols=values[0].length,out=[],cw=w/cols;
 for(let r=0;r<values.length;r++){let h=heights[r];for(let c=0;c<cols;c++){let cx=x+c*cw,base={page,group,x:cx,y,w:cw,h};out.push(makeItem({...base,kind:1,bg:r?0xffffff:0xe8f0ec,fg:0xc8d1cb,data:'web:table:1:'+r+':'+c+':frame'}),makeItem({...base,x:cx+2,y:y+2,w:cw-4,h:h-4,pt:10,step:1.5,text:values[r][c],data:'web:table:1:'+r+':'+c+':text'}))}y+=h}
 return out
}
export function replaceTable(doc,table,values,heights){
 if(!values.length||!values[0].length||values.length>100||values[0].length>20||values.some(r=>r.length!==values[0].length))throw Error('표 크기를 확인하세요.');
 let dim=dimensions(doc,table.page),l=layout(doc,table.page),height=heights.reduce((a,b)=>a+b,0);
 if(table.w/values[0].length<13||table.y+height>dim.h-l.bottom+.01)throw Error('표가 페이지 안에 들어가지 않습니다. 행/열을 줄이거나 새 페이지를 사용하세요.');
 let oldIds=new Set(table.ids);
 // Reject overlapping expansion. Existing objects remain intact rather than shifting arbitrary native elements.
 let oldEnd=Math.max(...table.ids.map(i=>doc.items[i].y+doc.items[i].h));
 if(table.y+height>oldEnd+.01&&doc.items.some((e,i)=>!oldIds.has(i)&&e.page===table.page&&e.x<table.x+table.w&&e.x+e.w>table.x&&e.y<table.y+height&&e.y+e.h>oldEnd+.01))throw Error('아래쪽 요소와 겹칩니다. 먼저 공간을 확보하세요.');
 const global=new Set(['GYO_FOLIO','GYO_LAYOUT','GYO_LAYOUT_H','GYO_SHEET','GYO_SHEET_H']),linked=new Set(['GYO_BLOCK','GYO_FONT','GYO_TYPO','GYO_KWORD','GYO_SPARK_CELL']);
 if(doc.meta.rows.some(r=>!global.has(r.k)&&!linked.has(r.k)||linked.has(r.k)&&(r.id===undefined||oldIds.has(r.id))))throw Error('현재 문서의 고급 속성을 보호하기 위해 표 구조 변경을 지원하지 않습니다.');
 let out=openGyo(serializeGyo(doc)),entries=makeTable(values,table,table.group,heights),map=new Map(),items=[],first=Math.min(...table.ids),selected=-1;
 for(let [i,e] of out.items.entries()){if(i===first){selected=items.length+1;items.push(...entries)}if(oldIds.has(i))continue;map.set(i,items.length);items.push(e)}
 out.items=items;out.tail='\n'+out.meta.rows.map(r=>{let line=r.line.trim();if(linked.has(r.k)){if(!map.has(r.id))throw Error('메타데이터를 재배치할 수 없습니다.');line=remapIndexedRecord(line,map.get(r.id))}return line}).join('\n')+'\n';
 return {doc:openGyo(serializeGyo(out)),selected};
}

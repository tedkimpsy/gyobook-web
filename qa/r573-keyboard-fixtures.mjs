import fs from'node:fs';import path from'node:path';import{openGyo,serializeGyo,makeItem}from'../public/gyo.mjs';
const dest=process.argv[2];fs.mkdirSync(dest,{recursive:true});const base=openGyo(fs.readFileSync('qa/geometry.gyo')),id='webflow:v1:00000000-1111-2222-3333-444444444444';const story=(page,text,y=25)=>makeItem({page,text,data:id,idx:-3,w:172,h:18,y,pt:11.5,step:1.55});
let x=story(0,'문자검수 A B C D E F G H'),z=story(1,'다음쪽 가나다 마바사 ABC');
for(let [name,items,tail,pages]of [
 ['rich',[x,z],'\nGYO_LAYOUT 19 19 25 25 2 8 1\nGYO_TEXT 0 1 0 4 1\n',2],
 ['mixed',[makeItem({page:0,kind:0,text:'별도 제목 보존',pt:15,bold:1,y:5,h:8}),x,z,makeItem({page:1,kind:1,x:30,y:100,w:30,h:20,fg:0x223344,bg:0xeeeeee})],'\nGYO_LAYOUT 19 19 25 25 2 8 1\n',2],
 ['single',[story(0,'한 문단에서 문자가 사라지거나 이동하면 안 됩니다.')],'\nGYO_LAYOUT 19 19 25 25 2 8 1\n',1],
 ['pure',[x,z],'\nGYO_LAYOUT 19 19 25 25 2 8 1\n',2]
]){let d={...base,items,tail,pages,images:[]};fs.writeFileSync(path.join(dest,name+'.gyo'),serializeGyo(d));let s=openGyo(fs.readFileSync(path.join(dest,name+'.gyo')));console.log(name,s.items.length,s.pages,[...s.meta.keyMap.keys()]);}

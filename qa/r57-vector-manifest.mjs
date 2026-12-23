import fs from 'node:fs';import path from 'node:path';import{openGyo,dimensions}from'../public/gyo.mjs';
const [, ,reportPath,output]=process.argv,base='templates',list=JSON.parse(fs.readFileSync(reportPath)).sourceNew;
const out={};for(let name of list){const d=openGyo(fs.readFileSync(path.join(base,name)));out[name]=Array.from({length:d.pages},(_,page)=>({size:dimensions(d,page),text:d.items.filter(e=>e.page===page&&e.kind===0&&e.w>0&&e.h>0).map(e=>e.text),
 path:d.items.filter(e=>e.page===page&&e.kind===8&&e.w>0&&e.h>0).map(e=>{const t=e.text.trim().split(/\s+/);return{x:e.x,y:e.y,w:e.w,h:e.h,pt:e.stroke,fg:e.fg,bg:e.bg,first:[+t[1],+t[2]]}})}))}
fs.writeFileSync(output,JSON.stringify(out));console.log('source files',list.length)

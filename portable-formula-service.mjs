import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {spawnSync} from 'node:child_process';
import {formulaNativeRecord,formulaTypstPage} from './portable-formula.mjs';
export function createPortableFormulaGyo(api,spec){
 const {blank,serializeGyo,appendItem}=api;const d=blank();const e=formulaNativeRecord(spec.source,spec);appendItem(d,e);
 d.tail='\n'+(e.w>172?'GYO_LAYOUT_H 19 19 25 25 4 8 1\n':'')+'GYO_BLOCK 0 930 0 0 -1\n';return serializeGyo(d)
}
export function portableFormulaPreview(api,bytes,{typstPath='typst',pythonPath=process.platform==='win32'?'python':'python3',previewScript,format='svg'}={}){
 let d=api.openGyo(bytes);if(d.pages!==1||d.items.length!==1||d.images?.length||d.items[0].kind!==9||d.items[0].data!=='math:latex:1')throw Error('원본 수식 형식 오류');
 let e=d.items[0],dir=fs.mkdtempSync(path.join(os.tmpdir(),'gyo-portable-math-'));try{
 const typ=path.join(dir,'formula.typ'),pdf=path.join(dir,'formula.pdf'),svg=path.join(dir,'formula.svg');fs.writeFileSync(typ,formulaTypstPage(e.text,{w:e.w,h:e.h,pt:e.pt,fg:e.fg,align:e.align,landscape:e.w>172}));
 const compile=spawnSync(typstPath,['compile','--ignore-system-fonts',typ,pdf],{encoding:'utf8',windowsHide:true,timeout:60000});if(compile.status!==0)throw Error('Typst 수식 조판 오류: '+(compile.stderr??'').slice(0,400));if(format==='pdf')return fs.readFileSync(pdf);
 if(previewScript){let p=spawnSync(pythonPath,[previewScript,pdf,svg,String(e.w),String(e.h),'tight'],{windowsHide:true,timeout:60000});if(p.status===0&&fs.existsSync(svg))return fs.readFileSync(svg)}
 // No PyMuPDF dependency. Native Typst SVG remains vector; crop full cell safely.
 const s=spawnSync(typstPath,['compile','--ignore-system-fonts','--format','svg',typ,svg],{encoding:'utf8',windowsHide:true,timeout:60000});if(s.status!==0)throw Error('Typst 벡터 미리보기 오류');
 let text=fs.readFileSync(svg,'utf8');const ww=e.w*72/25.4,hh=e.h*72/25.4;text=text.replace(/(<svg\b[^>]*?)width="[^"]+"/,'$1width="'+e.w+'mm"').replace(/(<svg\b[^>]*?)height="[^"]+"/,'$1height="'+e.h+'mm"').replace(/(<svg\b[^>]*?)viewBox="[^"]+"/,'$1viewBox="0 0 '+ww+' '+hh+'"');return Buffer.from(text)
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}

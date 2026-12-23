import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawnSync} from 'node:child_process';import {measureTypst} from './portable-measure-service.mjs';
export function portableMeasurePreview(api,bytes,{typstPath='typst',fontsDir,format='svg',crop=true}={}){
 if(!fontsDir||!fs.existsSync(path.join(fontsDir,'Pretendard-Regular.otf'))||!fs.existsSync(path.join(fontsDir,'Pretendard-Bold.otf')))throw Error('공통 Pretendard 조판 글꼴이 필요합니다.');
 if(!['pdf','svg'].includes(format))throw Error('Unknown preview format');
 let d=api.openGyo(bytes),dir=fs.mkdtempSync(path.join(os.tmpdir(),'gyo-portable-measure-'));try{
 let typ=path.join(dir,'measure.typ'),output=path.join(dir,'measure.'+format);fs.writeFileSync(typ,measureTypst(api,d,{includeFolio:format==='pdf'||!crop}));let args=['compile','--ignore-system-fonts','--font-path',fontsDir];if(format==='svg')args.push('--format','svg');args.push(typ,output);let r=spawnSync(typstPath,args,{encoding:'utf8',windowsHide:true,timeout:60000});if(r.status!==0)throw Error('도해 조판 실패: '+(r.stderr??'').slice(0,400));if(format==='pdf'||!crop)return fs.readFileSync(output);
 let x=Math.min(...d.items.map(e=>e.x)),y=Math.min(...d.items.map(e=>e.y)),w=Math.max(...d.items.map(e=>e.x+e.w))-x,h=Math.max(...d.items.map(e=>e.y+e.h))-y,mm=72/25.4;
 let s=fs.readFileSync(output,'utf8').replace(/(<svg\b[^>]*?)width="[^"]+"/,'$1width="'+w+'mm"').replace(/(<svg\b[^>]*?)height="[^"]+"/,'$1height="'+h+'mm"').replace(/(<svg\b[^>]*?)viewBox="[^"]+"/,'$1viewBox="'+x*mm+' '+y*mm+' '+w*mm+' '+h*mm+'"');return Buffer.from(s)
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}

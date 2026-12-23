import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {spawnSync} from 'node:child_process';
import {arrangeAnnotation,annotationGyo,annotationTypst,imageSize} from './portable-annotation.mjs';
import {measureLegacyAnnotation} from './annotation-legacy-measure.mjs';
export async function createPortableAnnotationGyo(api,spec,{measureFallback}={}){
 const bytes=typeof spec.image==='string'?Buffer.from(spec.image,'base64'):spec.image;
 const measure=async(fields)=>{try{return measureLegacyAnnotation(fields)}catch(err){if(!measureFallback)throw err;return await measureFallback(fields)}};
 let scene=await arrangeAnnotation({...spec,image:bytes},measure);return annotationGyo(api,scene)
}
async function previewScene(api,bytes,measureFallback){
 const d=api.openGyo(bytes);if(d.pages!==1||d.items.length!==24||d.images.length!==1||d.items.some((e,i)=>e.type!==20||e.idx!==i||e.group!==d.items[0].group))throw Error('그림 주석 원본 형식 오류');
 const image=d.images[0];imageSize(image.bytes);const fields=[],visualRows={};
 for(let e of d.items){if(e.kind!==0)continue;if(!e.text){visualRows[e.idx]=[];continue}
 // R54.5 export wraps these short native T20 cells as one row per explicit line.
 if(e.idx===-1||e.h<=e.pt*.55&&e.text.length<200){let v=e.text.replaceAll('\r','').split('\n');if(v.at(-1)==='')v.pop();visualRows[e.idx]=v;continue}
 fields.push({id:String(e.idx),text:e.text.replaceAll('\r',''),widthMM:e.w,pt:e.pt,step:e.step,font:'Pretendard',weight:e.bold?700:400,align:'left',wrapMode:'auto'});
 }
 if(fields.length){let measured;try{measured=measureLegacyAnnotation(fields)}catch(err){if(!measureFallback)throw err;measured=await measureFallback(fields)}
 for(let r of measured)visualRows[+r.id]=r.rows.map(x=>x.text)}
 const w=Math.max(...d.items.map(e=>e.x+e.w)),ht=Math.max(...d.items.map(e=>e.y+e.h));return {...d,visualRows,w,ht,landscape:w>172}
}
export async function portableAnnotationPreview(api,bytes,{typstPath='typst',fontsDir,format='svg',measureFallback}={}){
 if(!fontsDir||!fs.existsSync(path.join(fontsDir,'Pretendard-Regular.otf'))||!fs.existsSync(path.join(fontsDir,'Pretendard-Bold.otf')))throw Error('공통 Pretendard 조판 글꼴이 필요합니다.');
 let scene=await previewScene(api,bytes,measureFallback),dir=fs.mkdtempSync(path.join(os.tmpdir(),'gyo-portable-annotation-'));
 try{let image=scene.images[0],name=image.mime==='image/jpeg'?'image.jpg':'image.png',typ=path.join(dir,'annotation.typ'),output=path.join(dir,'annotation.'+format);fs.writeFileSync(path.join(dir,name),image.bytes);fs.writeFileSync(typ,annotationTypst(scene,name));let args=['compile','--ignore-system-fonts','--font-path',fontsDir];if(format==='svg')args.push('--format','svg');else if(format!=='pdf')throw Error('Invalid format');args.push(typ,output);let result=spawnSync(typstPath,args,{encoding:'utf8',windowsHide:true,timeout:60000});if(result.status!==0)throw Error('그림 주석 조판 실패: '+(result.stderr??'').slice(0,400));if(format==='pdf')return fs.readFileSync(output);
 const w=scene.w*72/25.4,h=scene.ht*72/25.4;let s=fs.readFileSync(output,'utf8').replace(/(<svg\b[^>]*?)width="[^"]+"/,'$1width="'+scene.w+'mm"').replace(/(<svg\b[^>]*?)height="[^"]+"/,'$1height="'+scene.ht+'mm"').replace(/(<svg\b[^>]*?)viewBox="[^"]+"/,'$1viewBox="0 0 '+w+' '+h+'"');return Buffer.from(s)
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}

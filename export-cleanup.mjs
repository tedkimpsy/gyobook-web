import fs from 'node:fs/promises';
const transient=new Set(['EBUSY','ENOTEMPTY','EPERM','EACCES','EMFILE','ENFILE']);
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
// Callers supply only a newly created job-private directory, after the worker's
// actual exit (and Windows Job Object containment/cleanup). Never suppress a
// persistent lock, publish a partial result, or terminate unrelated processes.
export async function removePrivate(dir){
 const deadline=performance.now()+(process.platform==='win32'?24000:6600);let delay=100;
 for(;;){
  try{
   await fs.rm(dir,{recursive:true,force:true});
   try{await fs.lstat(dir)}catch(e){if(e.code==='ENOENT')return;throw e}
   throw Object.assign(Error('Directory is still present'),{code:'ENOTEMPTY'});
  }catch(e){
   if(e.code==='ENOENT'){try{await fs.lstat(dir)}catch(check){if(check.code==='ENOENT')return;throw check}}
   const left=deadline-performance.now();
   if((!transient.has(e.code)&&e.code!=='ENOENT')||left<=0)throw Error('PDF 임시 파일 정리에 실패했습니다.',{cause:e});
   await pause(Math.min(left,delay));delay=Math.min(1500,delay+150);
  }
 }
}

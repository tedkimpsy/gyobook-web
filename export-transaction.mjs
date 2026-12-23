import {fileURLToPath} from 'node:url';import fs from 'node:fs';import fsp from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import {spawn,spawnSync} from 'node:child_process';import {createHash} from 'node:crypto';
const root=path.dirname(fileURLToPath(import.meta.url)),sleep=ms=>new Promise(r=>setTimeout(r,ms)),aborted=()=>Object.assign(Error('PDF 내보내기가 취소되었습니다.'),{name:'AbortError'});
const validPdf=b=>Buffer.isBuffer(b)&&b.length>=32&&b.subarray(0,5).toString()==='%PDF-'&&b.subarray(Math.max(0,b.length-4096)).includes(Buffer.from('%%EOF'));
export function pythonPath(env=process.env){return env.GYO_PYTHON||(process.platform==='win32'?'python':'python3')}
export function jobMode(env=process.env){let mode=env.GYO_JOB_MODE||'portable';if(!['portable','native'].includes(mode))throw Error('Unsupported job mode');if(mode==='native'&&(process.platform!=='win32'||!fs.existsSync(path.join(root,'job-supervisor.exe'))))throw Error('Native Windows job helper unavailable');return mode}
let capabilityCache=null;
export function portableCapabilities(env=process.env){
 const py=pythonPath(env),config=JSON.stringify([py,env.GYO_CHROME||'',env.GYO_JOB_MODE||'portable',env.PLAYWRIGHT_BROWSERS_PATH||'']);
 const previous=capabilityCache?.config===config?capabilityCache:null;
 if(previous&&(previous.value.ok||Date.now()<previous.retryAt))return previous.value;
 const r=spawnSync(py,[path.join(root,'runtime-probe.py')],{encoding:'utf8',timeout:15000,windowsHide:true,env});let value;
 try{value=JSON.parse(r.stdout);if(!value||typeof value.ok!=='boolean')throw Error();if(r.status!==0)value.ok=false}
 catch{value={ok:false,reason:r.error?.code==='ETIMEDOUT'?'timeout':'unavailable',error:'Python/Playwright runtime unavailable'}}
 // A busy system or a newly installed runtime should recover without a server restart.
 const failures=value.ok?0:Math.min((previous?.failures||0)+1,5);
 capabilityCache={config,value,failures,retryAt:value.ok?0:Date.now()+Math.min(60000,5000*2**(failures-1))};return value;
}
import {removePrivate} from './export-cleanup.mjs';
async function runEmergency(py,supervisor,state){return await new Promise(resolve=>{let p=spawn(py,[supervisor,'--emergency',state],{stdio:'ignore',windowsHide:true});p.once('error',()=>resolve(false));p.once('close',code=>resolve(code===0))})}
export async function executeExport({worker,request,signal,timeoutMs=240000,tempBase=os.tmpdir(),env={},maxBytes=256*1024*1024}){
 if(signal?.aborted)throw aborted();const merged={...process.env,...env},mode=jobMode(merged),py=pythonPath(merged),supervisor=path.join(root,'portable-supervisor.py');
 let caps=mode==='portable'?portableCapabilities(merged):null;if(mode==='portable'&&!caps.ok)throw Error(caps.reason==='timeout'?'PDF 출력 엔진 확인 시간이 초과됐습니다. 잠시 후 다시 시도하세요.':'PDF 출력에 필요한 Python·Playwright·Chromium과 설치 경로를 확인하세요.');if(caps){merged.GYO_CHROME=caps.browser;merged.GYO_PRINT_BROWSER='playwright'}let node=merged.GYO_NODE||process.execPath;
 let dir=await fsp.mkdtemp(path.join(tempBase,'gyobook-export-')),timer=null,watchdog=null,stop=null,cleanup=true;
 try{
  const tmp=path.join(dir,'temp');await fsp.mkdir(tmp);const out=path.join(dir,'result.bin'),errFile=path.join(dir,'error.txt'),cancelFile=path.join(dir,'cancel'),state=path.join(dir,'supervisor-state.json');
  const launcher=mode==='native'?path.join(root,'job-supervisor.exe'):py,args=mode==='native'?[node,worker,out,errFile]:[supervisor,node,worker,out,errFile,cancelFile,state];
  const child=spawn(launcher,args,{cwd:path.dirname(worker),windowsHide:true,env:{...merged,GYO_JOB_TEMP:tmp,GYO_JOB_MODE:mode},stdio:['pipe','ignore','ignore']});
  let settled=false;const ended=new Promise(resolve=>{child.once('error',err=>{settled=true;resolve({err})});child.once('close',(code,signal)=>{settled=true;resolve({code,signal})})});
  let cancelled=false,timed=false,stopPromise=null,rejectFatal;const fatal=new Promise((_,reject)=>rejectFatal=reject);
  const requestStop=()=>{if(stopPromise)return;stopPromise=(async()=>{if(mode==='native'){try{child.kill('SIGKILL')}catch{}return}await fsp.writeFile(cancelFile,'cancel',{flag:'wx'}).catch(e=>{if(e.code!=='EEXIST')throw e});watchdog=setTimeout(async()=>{if(settled)return;let ok=false;try{ok=await runEmergency(py,supervisor,state)}catch{}if(!ok&&!settled){cleanup=false;rejectFatal(Error('작업 중단 확인에 실패했습니다. 출력은 저장되지 않았습니다.'))}},8000)})().catch(e=>{cleanup=false;rejectFatal(e)})};
  stop=()=>{cancelled=true;requestStop()};signal?.addEventListener('abort',stop,{once:true});if(signal?.aborted)stop();timer=setTimeout(()=>{timed=true;requestStop()},timeoutMs);child.stdin.on('error',()=>{});child.stdin.end(JSON.stringify(request));
  let r=await Promise.race([ended,fatal]);if(stopPromise)await stopPromise;if(mode==='portable'&&(r.code===126||r.signal)){if(fs.existsSync(state)&&!await runEmergency(py,supervisor,state)){cleanup=false;throw Error('작업 중단 확인에 실패했습니다. 출력은 저장되지 않았습니다.')}}if(cancelled||signal?.aborted)throw aborted();if(timed)throw Error('PDF 처리 시간이 초과되었습니다.');
  if(r.code!==0){let message='PDF 출력에 실패했습니다.';try{message=(await fsp.readFile(errFile,'utf8')).slice(0,1000)||message}catch{}throw Error(message)}
  const size=(await fsp.stat(out)).size;if(size<1||size>maxBytes)throw Error('PDF 출력 크기가 올바르지 않습니다.');const bytes=await fsp.readFile(out);if(signal?.aborted)throw aborted();
  if(request.preflight){let report=JSON.parse(bytes.toString('utf8'));if(!report||typeof report!=='object')throw Error('검수 보고서가 올바르지 않습니다.');return {report}}
  if(request.route==='typst-source'){if(bytes.length<22||bytes.readUInt32LE(0)!==0x04034b50||bytes.readUInt32LE(bytes.length-22)!==0x06054b50)throw Error('불완전한 Typst 원고 묶음이 차단되었습니다.')}else if(!validPdf(bytes))throw Error('불완전한 PDF 출력이 차단되었습니다.');return {bytes,sha256:createHash('sha256').update(bytes).digest('hex')};
 }finally{clearTimeout(timer);clearTimeout(watchdog);if(stop)signal?.removeEventListener('abort',stop);if(cleanup)await removePrivate(dir)}
}
export async function publishPdfNoReplace(dest,bytes,{signal,env=process.env}={}){
 if(signal?.aborted)throw aborted();if(path.extname(dest).toLowerCase()!=='.pdf'||!validPdf(bytes))throw Error('PDF 파일 이름 또는 출력 데이터가 올바르지 않습니다.');dest=path.resolve(dest);const exists=async()=>{try{await fsp.lstat(dest);return true}catch(e){if(e.code==='ENOENT'||e.code==='ENOTDIR')return false;throw e}};let present;try{present=await exists()}catch{throw Error('저장 위치에 접근할 수 없습니다. 폴더와 권한을 확인하세요.')}if(present)throw Error('같은 이름의 파일이 있습니다. 다른 이름을 선택하세요.');let dir=path.dirname(dest),stageDir;try{stageDir=await fsp.mkdtemp(path.join(dir,'.gyobook-output-'))}catch{throw Error('선택한 저장 폴더에 임시 파일을 만들 수 없습니다. 폴더와 권한을 확인하세요.')}let stage=path.join(stageDir,'result.pdf');
 try{let h=await fsp.open(stage,'wx');try{await h.writeFile(bytes);await h.sync()}finally{await h.close()}if(signal?.aborted)throw aborted();
  try{if(process.platform==='win32'){let code=await new Promise((resolve,reject)=>{let c=spawn(pythonPath(env),[path.join(root,'portable-publish.py'),stage,path.resolve(dest)],{windowsHide:true,stdio:'ignore'});c.once('error',reject);c.once('close',resolve)});if(code===17)throw Object.assign(Error('exists'),{code:'EEXIST'});if(code!==0)throw Error('exclusive rename failed')}else await fsp.link(stage,path.resolve(dest))}catch(e){let conflict=e.code==='EEXIST';if(!conflict)try{conflict=await exists()}catch{}if(conflict)throw Error('같은 이름의 파일이 있습니다. 다른 이름을 선택하세요.');throw Error('기존 파일을 덮어쓰지 않는 PDF 저장을 완료하지 못했습니다. 저장 위치를 확인하세요.')}
  return path.resolve(dest)
 }finally{await removePrivate(stageDir)}
}
export function attachExportSignal(req,res){const controller=new AbortController();const close=()=>{if(!res.writableEnded)controller.abort()};req.once('aborted',close);res.once('close',close);if(req.aborted||res.destroyed)controller.abort();return {signal:controller.signal,dispose(){req.removeListener('aborted',close);res.removeListener('close',close)}}}

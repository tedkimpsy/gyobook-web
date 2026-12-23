"""Real Typst ZIP generation under a temporary Windows reader denying delete.
Two isolated jobs: a released lock must allow output, a persistent lock must not.
"""
from pathlib import Path
import ctypes as c,ctypes.wintypes as w,subprocess,tempfile,time,os,sys,json
if os.name!='nt':raise SystemExit('Windows handle integration test')
root=Path(__file__).resolve().parents[1];out=Path(sys.argv[1]).resolve();out.mkdir(exist_ok=True,parents=True);kernel=c.WinDLL('kernel32',use_last_error=True);create=kernel.CreateFileW;create.restype=w.HANDLE;create.argtypes=[w.LPCWSTR,w.DWORD,w.DWORD,c.c_void_p,w.DWORD,w.DWORD,w.HANDLE];kernel.CloseHandle.argtypes=[w.HANDLE];report={}
js="""import fs from'node:fs';import path from'node:path';import{executeExport}from'./export-transaction.mjs';try{let {bytes:x}=await executeExport({worker:path.resolve('export-worker.mjs'),request:{route:'typst-source',gyo:fs.readFileSync('templates/001.gyo').toString('base64')},tempBase:process.argv[1],timeoutMs:180000});console.log('ZIP',x.subarray(0,2).toString(),x.length);if(!x.subarray(0,2).equals(Buffer.from('PK')))process.exitCode=2}catch(e){console.log('NO_FILE',e.message);process.exitCode=23}"""
for mode in ['released','persistent']:
 with tempfile.TemporaryDirectory(dir=out)as tmp:
  base=Path(tmp);p=subprocess.Popen(['node','--input-type=module','-e',js,str(base)],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.PIPE);h=None;start=time.monotonic();hit=None
  try:
   while time.monotonic()-start<120 and p.poll()is None:
    for f in base.glob('gyobook-export-*/temp/gyo-typst-source-*/bundle/fonts/Pretendard-Regular.otf'):
     try:
      if f.stat().st_size<200000:continue
     except OSError:continue
     handle=create(str(f),0x80000000,3,None,3,0,None)
     if handle not in [None,c.c_void_p(-1).value]:h=handle;hit=f;break
    if h is not None:break
    time.sleep(.02)
   assert h is not None,(mode,'no real worker font bundle observed',p.poll(),p.communicate()if p.poll()is not None else '')
   # Wait until the worker has produced its own final ZIP before starting
   # the hold interval, so a fast render cannot disguise the deletion gate.
   job=hit.parents[2];ready=time.monotonic()
   while time.monotonic()-ready<90 and not list(job.glob('*.zip')) and p.poll()is None:time.sleep(.05)
   if mode=='released':
    time.sleep(8.5);assert p.poll() is None and hit.exists();kernel.CloseHandle(h);h=None
   so,se=p.communicate(timeout=100);stdout=so.decode('utf8','replace');duration=round(time.monotonic()-start,2)
   if mode=='released':assert p.returncode==0 and stdout.startswith('ZIP PK') and not list(base.iterdir()),(p.returncode,stdout,se[:200],list(base.iterdir()))
   else:assert p.returncode==23 and stdout.startswith('NO_FILE') and hit.exists() and not list(base.rglob('result.bin')),(p.returncode,stdout,se[:200],hit.exists(),list(base.rglob('result.bin')))
   report[mode]={'elapsed_s':duration,'sent_file':p.returncode==0,'exit':p.returncode,'temporary_locked_file_remained_at_decision':hit.exists(),'child_stdout':stdout.strip()}
  finally:
   if h is not None:kernel.CloseHandle(h)
   if p.poll() is None:p.terminate();p.wait()
 (out/'nested-lock.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),'utf8');print(mode,report[mode],flush=True)

"""Actual installed Windows filesystem sharing + ordinary print-preview HTTP. No unrelated files or processes."""
import ctypes as ct,ctypes.wintypes as wt,os,tempfile,time,socket,urllib.request,urllib.error,json,threading,base64,subprocess
from pathlib import Path
import sys,shutil,re
if os.name!='nt':raise SystemExit('Windows deny-delete integration test requires Windows.')
root=Path(__file__).resolve().parents[1];q=root/'qa'
if len(sys.argv)<2:raise SystemExit('Usage: python qa/r57-print-cleanup-lock.py NEW_EVIDENCE_DIR [released|persistent]')
stage=Path(sys.argv[1]).resolve();stage.mkdir(exist_ok=True,parents=True)
if any(stage.iterdir()):raise SystemExit('Use a new empty evidence folder; existing files are never replaced.')
node=os.environ.get('GYO_NODE') or shutil.which('node');assert node,'Node required'
records=[];assert(q/'geometry.gyo').is_file(),'run inside the Web source tree'
kernel=ct.WinDLL('kernel32',use_last_error=True);create=kernel.CreateFileW;create.argtypes=[wt.LPCWSTR,wt.DWORD,wt.DWORD,ct.c_void_p,wt.DWORD,wt.DWORD,wt.HANDLE];create.restype=wt.HANDLE;kernel.CloseHandle.argtypes=[wt.HANDLE]
def run(mode):
 with tempfile.TemporaryDirectory(prefix='only-synthetic-',dir=stage) as td:
  base=Path(td);sk=socket.socket();sk.bind(('127.0.0.1',0));port=sk.getsockname()[1];sk.close();url=f'http://127.0.0.1:{port}';env={**os.environ,'PORT':str(port),'GYO_PYTHON':os.environ.get('GYO_PYTHON') or sys.executable,'GYO_NODE':node,'GYO_PORTABLE':'1','GYO_JOB_MODE':'portable','GYO_PORTABLE_LOCAL_BROWSER':'1','PYTHONNOUSERSITE':'1','TMP':td,'TEMP':td}
  with (stage/f'{mode}-server.log').open('wb') as out:
   proc=subprocess.Popen([env['GYO_NODE'],'server.mjs'],cwd=root,env=env,stdout=out,stderr=out,creationflags=0x08000000);h=None
   try:
    for i in range(240):
     try:urllib.request.urlopen(url,timeout=2);break
     except:time.sleep(.25)
    for probe in range(16):
     cap=json.load(urllib.request.urlopen(url+'/api/print-runtime',timeout=75));print(mode,'probe',probe,cap['available'],flush=True)
     if cap['available']:break
     time.sleep(2)
    else:raise RuntimeError('Actual portable print engine not available after cold retries')
    body=json.dumps({'gyo':base64.b64encode((q/'geometry.gyo').read_bytes()).decode(),'edition':'ordinary','wrap':'auto','preflight':True,'options':{'mode':'live'}}).encode();resp={}
    def post():
     try:
      with urllib.request.urlopen(urllib.request.Request(url+'/api/print-job',data=body,headers={'Content-Type':'application/json'}),timeout=210)as r:resp.update(status=r.status,body=r.read().decode('utf8'))
     except urllib.error.HTTPError as e:resp.update(status=e.code,body=e.read().decode('utf8'))
     except Exception as e:resp.update(status=-1,body=str(e))
    task=threading.Thread(target=post);task.start();start=time.monotonic();hit=None
    while task.is_alive() and time.monotonic()-start<140:
     for f in base.glob('gyobook-export-*/temp/gyo-physical-*/in.pdf'):
      try:
       if not f.is_file()or f.stat().st_size<100:continue
      except OSError:continue
      val=create(str(f),0x80000000,3,None,3,0,None)
      if val not in (None,ct.c_void_p(-1).value):h=val;hit=f;break
     if h is not None:break
     time.sleep(.012)
    assert h is not None,(mode,'did not capture a real private worker input',resp)
    watched=time.monotonic();seenResult=False;failedWhileLocked=None;resultPreRelease=False
    if mode=='released':
     # Wait until the later preflight stage starts or normalization spends enough time with the open file. 
     while time.monotonic()-watched<24 and task.is_alive() and not list(base.glob('gyobook-export-*/temp/gyo-print-job-*')):time.sleep(.02)
     time.sleep(2.6);assert task.is_alive()and hit.exists(),('published with file still locked',resp)
     resultPreRelease=bool(list(base.rglob('result.bin')));kernel.CloseHandle(h);h=None
    else:
     while task.is_alive() and time.monotonic()-watched<155:
      seenResult|=any(base.glob('gyobook-export-*/result.bin')); time.sleep(.04)
     failedWhileLocked=hit.is_file()
    task.join(160);assert not task.is_alive(),mode;secs=round(time.monotonic()-start,2); private=[x for x in base.glob('gyobook-export-*') if x.exists()]
    if mode=='released':
     v=json.loads(resp['body']);assert resp['status']==200 and len(v['pages'])==2 and not private and not resultPreRelease, (mode,resp,str(private)[:200])
    else:assert resp['status']>=400 and '임시 파일 정리' in resp['body'] and not seenResult and failedWhileLocked and not re.search(r'[A-Za-z]:[/\\\\]',resp['body']) and not any(s in resp['body']for s in ['gyo-physical-','EPERM','unlink']), (resp,seenResult,failedWhileLocked)
    val={'scenario':mode,'elapsedSeconds':secs,'actualHTTP':resp['status'],'returnedPages':2 if mode=='released' else None,'noOutputBeforeRelease':not resultPreRelease if mode=='released'else None,'error':None if mode=='released' else resp['body'],'publishedResultWhilePermanentlyLocked':seenResult if mode!='released' else None,'remainingAtReport':len(private),'target':'job-private normalization input; actual Win32 deny-delete','oldSourceTouched':False};records.append(val);(stage/f'actual-print-lock-{mode}.json').write_text(json.dumps(records,ensure_ascii=False,indent=2),encoding='utf8');print(val,flush=True)
   finally:
    if h is not None:kernel.CloseHandle(h)
    proc.terminate();proc.wait()
import sys
for mode in (sys.argv[2:] or ['released','persistent']):
 assert mode in ('released','persistent');run(mode)


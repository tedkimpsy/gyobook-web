from pathlib import Path
import ctypes as c,ctypes.wintypes as w,sys,os,subprocess,tempfile,time,json
if os.name!='nt':raise SystemExit('Windows exclusive handle test; run on Windows.')
root=Path(__file__).resolve().parents[1];out=Path(sys.argv[1]).resolve();out.mkdir(exist_ok=True,parents=True)
kernel=c.WinDLL('kernel32',use_last_error=True);create=kernel.CreateFileW;create.restype=w.HANDLE;create.argtypes=[w.LPCWSTR,w.DWORD,w.DWORD,c.c_void_p,w.DWORD,w.DWORD,w.HANDLE];kernel.CloseHandle.argtypes=[w.HANDLE]
results={}
for mode in ['release-after-old-deadline','persistent']:
 with tempfile.TemporaryDirectory(dir=out)as temp:
  d=Path(temp)/'private';d.mkdir();f=d/'output.bin';f.write_bytes(b'restricted synthetic file')
  h=create(str(f),0x80000000,0,None,3,0,None);assert h not in [None,c.c_void_p(-1).value]
  code="import{removePrivate}from'./export-cleanup.mjs';try{await removePrivate(process.argv[1]);console.log('cleared')}catch(e){console.log(e.message);process.exitCode=9}"
  start=time.monotonic();p=subprocess.Popen(['node','--input-type=module','-e',code,str(d)],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
  try:
   if mode.startswith('release'):
    time.sleep(8.4);assert p.poll() is None and d.exists();kernel.CloseHandle(h);h=None;so,se=p.communicate(timeout=30);assert p.returncode==0 and not d.exists()
   else:
    so,se=p.communicate(timeout=40);assert p.returncode==9 and d.exists() and f.exists() and '실패' in so.decode()
   results[mode]={'elapsedSeconds':round(time.monotonic()-start,2),'exit':p.returncode,'removed':not d.exists()}
  finally:
   if h is not None:kernel.CloseHandle(h)
  if d.exists():
   p2=subprocess.run(['node','--input-type=module','-e',code,str(d)],cwd=root,capture_output=True);assert p2.returncode==0 and not d.exists()
(out/'cleanup-report.json').write_text(json.dumps(results,indent=2),'utf8');print(results)

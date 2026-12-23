"""Portable job process supervision. Only the owned worker subtree is affected."""
import sys, os, time, json, pathlib, tempfile, subprocess, signal
import psutil

def living(p):
 try:return p.is_running() and p.status()!=psutil.STATUS_ZOMBIE
 except psutil.Error:return False

def remember_tree(root,known):
 try:
  for p in [root,*root.children(recursive=True)]:
   if living(p):known[(p.pid,p.create_time())]=p
 except psutil.Error:pass

def stop_owned(root,known):
 # Freeze the root before enumeration, then repeat until no new descendants.
 # This prevents our trusted worker from launching a new Chromium child while cancelling.
 if living(root):
  try:root.suspend()
  except psutil.NoSuchProcess:pass
 for _ in range(5):
  count=len(known);remember_tree(root,known)
  for p in list(known.values()):
   if living(p):
    try:p.suspend()
    except psutil.NoSuchProcess:pass
  if len(known)==count:break
 # POSIX session contains all normal worker children; process inspection adds explicit verification.
 if os.name!='nt' and living(root):
  try:
   if os.getpgid(root.pid)==root.pid:os.killpg(root.pid,signal.SIGKILL)
  except ProcessLookupError:pass
 for p in reversed(list(known.values())):
  if living(p):
   try:p.kill()
   except psutil.NoSuchProcess:pass
 _,alive=psutil.wait_procs(list(known.values()),timeout=5)
 survivors=[p.pid for p in alive if living(p)]
 if survivors:raise RuntimeError('Owned process tree did not terminate: '+','.join(map(str,survivors)))

def emergency(state):
 state=pathlib.Path(state);r=json.loads(state.read_text(encoding='utf8'));journal=state.with_suffix('.jsonl')
 if journal.exists():
  for line in journal.read_text(encoding='utf8').splitlines():
   try:r=json.loads(line)
   except ValueError:pass
 if os.name=='nt' and r.get('windowsJob'):return emergency_windows_job(r)
 known={}
 for pid,created in [(r['pid'],r['created']),*r.get('owned',[])]:
  try:
   p=psutil.Process(pid)
   if abs(p.create_time()-created)<.01:known[(pid,created)]=p
  except psutil.NoSuchProcess:pass
 if not known:return
 # Root may have died; still terminate each verified descendant by PID plus creation identity.
 root=next(iter(known.values()))
 stop_owned(root,known)

def save_state(state,supervisor,known):
 data={'pid':supervisor.pid,'created':supervisor.create_time(),'owned':[list(k) for k in known]}
 if not state.exists():
  with state.open('x',encoding='utf8') as f:f.write(json.dumps(data));f.flush();os.fsync(f.fileno())
 else:
  with state.with_suffix('.jsonl').open('a',encoding='utf8') as f:f.write(json.dumps(data)+'\n');f.flush();os.fsync(f.fileno())

# Windows kernel-backed job containment. No optional native helper executable.
def windows_job(node,worker,out,err,cancel,state):
 import ctypes as c,ctypes.wintypes as w,msvcrt
 k=c.WinDLL('kernel32',use_last_error=True)
 class BASIC(c.Structure):
  _fields_=[('PerProcessUserTimeLimit',c.c_int64),('PerJobUserTimeLimit',c.c_int64),('LimitFlags',w.DWORD),('MinimumWorkingSetSize',c.c_size_t),('MaximumWorkingSetSize',c.c_size_t),('ActiveProcessLimit',w.DWORD),('Affinity',c.c_size_t),('PriorityClass',w.DWORD),('SchedulingClass',w.DWORD)]
 class IO(c.Structure):
  _fields_=[(x,c.c_uint64) for x in ('ReadOperationCount','WriteOperationCount','OtherOperationCount','ReadTransferCount','WriteTransferCount','OtherTransferCount')]
 class EXT(c.Structure):
  _fields_=[('BasicLimitInformation',BASIC),('IoInfo',IO),('ProcessMemoryLimit',c.c_size_t),('JobMemoryLimit',c.c_size_t),('PeakProcessMemoryUsed',c.c_size_t),('PeakJobMemoryUsed',c.c_size_t)]
 class ACCT(c.Structure):
  _fields_=[(x,c.c_int64)for x in ('TotalUserTime','TotalKernelTime','ThisPeriodTotalUserTime','ThisPeriodTotalKernelTime')]+[(x,w.DWORD)for x in ('TotalPageFaultCount','TotalProcesses','ActiveProcesses','TotalTerminatedProcesses')]
 class STARTUP(c.Structure):
  _fields_=[('cb',w.DWORD),('lpReserved',w.LPWSTR),('lpDesktop',w.LPWSTR),('lpTitle',w.LPWSTR),('dwX',w.DWORD),('dwY',w.DWORD),('dwXSize',w.DWORD),('dwYSize',w.DWORD),('dwXCountChars',w.DWORD),('dwYCountChars',w.DWORD),('dwFillAttribute',w.DWORD),('dwFlags',w.DWORD),('wShowWindow',w.WORD),('cbReserved2',w.WORD),('lpReserved2',c.c_void_p),('hStdInput',w.HANDLE),('hStdOutput',w.HANDLE),('hStdError',w.HANDLE)]
 class STARTUP_EX(c.Structure):_fields_=[('StartupInfo',STARTUP),('lpAttributeList',c.c_void_p)]
 class PI(c.Structure):_fields_=[('hProcess',w.HANDLE),('hThread',w.HANDLE),('dwProcessId',w.DWORD),('dwThreadId',w.DWORD)]
 def bind(name,args,result=w.BOOL):
  fn=getattr(k,name);fn.argtypes=args;fn.restype=result;return fn
 create=bind('CreateJobObjectW',[c.c_void_p,w.LPCWSTR],w.HANDLE)
 setinfo=bind('SetInformationJobObject',[w.HANDLE,c.c_int,c.c_void_p,w.DWORD])
 query=bind('QueryInformationJobObject',[w.HANDLE,c.c_int,c.c_void_p,w.DWORD,c.c_void_p])
 term=bind('TerminateJobObject',[w.HANDLE,w.UINT])
 close=bind('CloseHandle',[w.HANDLE])
 init=bind('InitializeProcThreadAttributeList',[c.c_void_p,w.DWORD,w.DWORD,c.POINTER(c.c_size_t)])
 update=bind('UpdateProcThreadAttribute',[c.c_void_p,w.DWORD,c.c_size_t,c.c_void_p,c.c_size_t,c.c_void_p,c.c_void_p])
 delete=bind('DeleteProcThreadAttributeList',[c.c_void_p],None)
 spawn=bind('CreateProcessW',[w.LPCWSTR,w.LPWSTR,c.c_void_p,c.c_void_p,w.BOOL,w.DWORD,c.c_void_p,w.LPCWSTR,c.POINTER(STARTUP),c.POINTER(PI)])
 wait=bind('WaitForSingleObject',[w.HANDLE,w.DWORD],w.DWORD)
 exitcode=bind('GetExitCodeProcess',[w.HANDLE,c.POINTER(w.DWORD)])
 def check(ok,what):
  if not ok:raise RuntimeError(f'{what} (Win32 error {c.get_last_error()})')
 supervisor=psutil.Process()
 # Job assignment is part of process creation, so a crash cannot orphan an uncontained worker.
 with state.open('x',encoding='utf8')as f:
  f.write(json.dumps({'pid':supervisor.pid,'created':supervisor.create_time(),'owned':[],'windowsJob':True}));f.flush();os.fsync(f.fileno())
 job=create(None,None);check(job,'CreateJobObject')
 pi=PI();attrs=None;initialized=False
 def active():
  info=ACCT();check(query(job,1,c.byref(info),c.sizeof(info),None),'Query job accounting');return info.ActiveProcesses
 def stop():
  if active():check(term(job,125),'Terminate owned job')
  deadline=time.monotonic()+8
  while active():
   if time.monotonic()>=deadline:raise RuntimeError('Owned Windows job did not become empty')
   time.sleep(.02)
 try:
  x=EXT();x.BasicLimitInformation.LimitFlags=0x2000 # JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
  check(setinfo(job,9,c.byref(x),c.sizeof(x)),'Configure kill-on-close')
  with tempfile.TemporaryFile(mode='w+b',dir=out.parent)as data,open(os.devnull,'w+b')as null:
   data.write(sys.stdin.buffer.read());data.seek(0)
   if cancel.exists():return 125
   hin=msvcrt.get_osfhandle(data.fileno());hout=msvcrt.get_osfhandle(null.fileno())
   # Only these private input/output handles are inherited. The job handle is not inherited.
   os.set_handle_inheritable(hin,True);os.set_handle_inheritable(hout,True)
   size=c.c_size_t();init(None,2,0,c.byref(size));attrs=c.create_string_buffer(size.value)
   check(init(attrs,2,0,c.byref(size)),'Initialize process attributes');initialized=True
   handles=(w.HANDLE*2)(hin,hout);jobs=(w.HANDLE*1)(job)
   check(update(attrs,0,0x00020002,handles,c.sizeof(handles),None,None),'Set inherited handle list')
   check(update(attrs,0,0x0002000D,jobs,c.sizeof(jobs),None,None),'Set atomic job list')
   si=STARTUP_EX();si.StartupInfo.cb=c.sizeof(si);si.StartupInfo.dwFlags=0x100;si.StartupInfo.hStdInput=hin;si.StartupInfo.hStdOutput=hout;si.StartupInfo.hStdError=hout;si.lpAttributeList=c.cast(attrs,c.c_void_p)
   cmd=c.create_unicode_buffer(subprocess.list2cmdline([str(node),str(worker),str(out),str(err)]))
   check(spawn(str(node),cmd,None,None,True,0x00080000|0x08000000,None,str(worker.parent),c.byref(si.StartupInfo),c.byref(pi)),'Start contained PDF worker')
   # The worker's process handle identifies the exact process even if its PID is reused.
   close(pi.hThread);pi.hThread=None
   os.set_handle_inheritable(hin,False);os.set_handle_inheritable(hout,False)
   while True:
    if cancel.exists():stop();return 125
    status=wait(pi.hProcess,20)
    if status==0:break
    if status!=258:raise RuntimeError(f'Wait for owned worker failed ({status})')
   rc=w.DWORD();check(exitcode(pi.hProcess,c.byref(rc)),'Read worker exit status')
   stop() # even an unexpected lingering browser/renderer belongs solely to this job
   return rc.value
 finally:
  try:
   # Job close is last-resort containment if an exception/crash interrupts normal cleanup.
   stop()
  finally:
   if initialized:delete(attrs)
   if pi.hThread:close(pi.hThread)
   if pi.hProcess:close(pi.hProcess)
   close(job)

def emergency_windows_job(r):
 # The only process terminated here is the recorded, creation-time-verified supervisor.
 # Closing its private, non-inherited job handle kills the atomically contained descendants.
 import ctypes as c,ctypes.wintypes as w
 k=c.WinDLL('kernel32',use_last_error=True)
 k.OpenProcess.argtypes=[w.DWORD,w.BOOL,w.DWORD];k.OpenProcess.restype=w.HANDLE
 k.GetProcessTimes.argtypes=[w.HANDLE,c.POINTER(w.FILETIME),c.POINTER(w.FILETIME),c.POINTER(w.FILETIME),c.POINTER(w.FILETIME)];k.GetProcessTimes.restype=w.BOOL
 k.TerminateProcess.argtypes=[w.HANDLE,w.UINT];k.TerminateProcess.restype=w.BOOL
 k.WaitForSingleObject.argtypes=[w.HANDLE,w.DWORD];k.WaitForSingleObject.restype=w.DWORD
 k.CloseHandle.argtypes=[w.HANDLE];k.CloseHandle.restype=w.BOOL
 h=k.OpenProcess(0x0001|0x1000|0x00100000,False,r['pid'])
 if not h:
  if c.get_last_error()==87:return # PID no longer exists
  raise RuntimeError('Cannot verify Windows job supervisor handle')
 try:
  a,b,d,e=w.FILETIME(),w.FILETIME(),w.FILETIME(),w.FILETIME()
  if not k.GetProcessTimes(h,c.byref(a),c.byref(b),c.byref(d),c.byref(e)):raise RuntimeError('Cannot verify Windows job supervisor identity')
  created=((a.dwHighDateTime<<32)|a.dwLowDateTime)/1e7-11644473600
  if abs(created-r['created'])>=.01:return # reused PID: do not touch
  if k.WaitForSingleObject(h,0)==0:return
  if not k.TerminateProcess(h,125) and k.WaitForSingleObject(h,0)!=0:raise RuntimeError('Cannot terminate owned Windows job supervisor')
  if k.WaitForSingleObject(h,8000)!=0:raise RuntimeError('Owned Windows job supervisor did not terminate')
 finally:k.CloseHandle(h)

def main():
 if len(sys.argv)==2 and sys.argv[1]=='--probe':
  print(json.dumps({'ok':True,'psutil':psutil.__version__,'platform':sys.platform}));return 0
 if len(sys.argv)==3 and sys.argv[1]=='--emergency':
  try:emergency(sys.argv[2]);return 0
  except psutil.NoSuchProcess:return 0
 if len(sys.argv)!=7:raise RuntimeError('Invalid private job invocation')
 node,worker,out,err,cancel,state=map(pathlib.Path,sys.argv[1:])
 if os.name=='nt':return windows_job(node,worker,out,err,cancel,state)
 supervisor=psutil.Process();save_state(state,supervisor,{})
 root=None;known={};proc=None
 try:
  # No output is published until the complete worker exits. Input spool lives only in private temp.
  with tempfile.TemporaryFile(mode='w+b',dir=out.parent) as data:
   data.write(sys.stdin.buffer.read());data.seek(0)
   if cancel.exists():return 125
   proc=subprocess.Popen([str(node),str(worker),str(out),str(err)],stdin=data,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,cwd=worker.parent,start_new_session=os.name!='nt',creationflags=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0)
   root=psutil.Process(proc.pid);remember_tree(root,known);save_state(state,supervisor,known);last=len(known)
   while proc.poll() is None:
    remember_tree(root,known)
    if len(known)!=last:save_state(state,supervisor,known);last=len(known)
    if cancel.exists():
     stop_owned(root,known);proc.wait(timeout=5);return 125
    time.sleep(.02)
   # Do not leave a browser/helper after an abnormal exit or a normal job.
   if any(living(p) for p in known.values() if p.pid!=root.pid):stop_owned(root,known)
   return proc.returncode
 finally:
  if root is not None and any(living(p) for p in known.values()):
   stop_owned(root,known)
if __name__=='__main__':
 try:sys.exit(main())
 except Exception as x:
  if len(sys.argv)==7:
   try:pathlib.Path(sys.argv[4]).write_text('Portable job supervision failed: '+str(x)[:400],encoding='utf8')
   except Exception:pass
  else:print(str(x),file=sys.stderr)
  sys.exit(126)

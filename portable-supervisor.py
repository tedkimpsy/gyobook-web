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

def main():
 if len(sys.argv)==2 and sys.argv[1]=='--probe':
  print(json.dumps({'ok':True,'psutil':psutil.__version__,'platform':sys.platform}));return 0
 if len(sys.argv)==3 and sys.argv[1]=='--emergency':
  try:emergency(sys.argv[2]);return 0
  except psutil.NoSuchProcess:return 0
 if len(sys.argv)!=7:raise RuntimeError('Invalid private job invocation')
 node,worker,out,err,cancel,state=map(pathlib.Path,sys.argv[1:])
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

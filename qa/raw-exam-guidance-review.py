"""Local synthetic review; raw native template paths must never expose exam answers."""
from pathlib import Path
import os,socket,subprocess,sys,time,urllib.request,urllib.error,json,concurrent.futures
root=Path(__file__).resolve().parents[1]
ids=[228,531,*range(819,835)]
routes=['/api/pdf','/api/preview-html','/api/template-preview','/api/exam-pdf?edition=student','/api/exam-pdf?edition=teacher','/api/exam-pdf?edition=key','/api/preview-html?edition=student','/api/preview-html?edition=teacher','/api/preview-html?edition=key']
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
base=f'http://127.0.0.1:{port}'
env={**os.environ,'PORT':str(port),'GYO_PORTABLE':'1','GYO_JOB_MODE':'portable','GYO_PORTABLE_LOCAL_BROWSER':'1','GYO_PYTHON':sys.executable}
p=subprocess.Popen([env.get('GYO_NODE','node'),'server.mjs'],cwd=root,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
 for _ in range(100):
  try:
   with urllib.request.urlopen(base+'/api/features',timeout=1) as resp:assert resp.status==200
   break
  except OSError:time.sleep(.3)
 else:raise RuntimeError('server startup failed')
 def check(pair):
  n,route=pair;req=urllib.request.Request(base+route,data=(root/f'templates/{n}.gyo').read_bytes(),method='POST')
  try:
   with urllib.request.urlopen(req,timeout=60) as x:status=x.status;body=x.read()
  except urllib.error.HTTPError as x:status=x.code;body=x.read()
  text=body.decode('utf8','replace')
  assert status==400 and not body.startswith((b'%PDF',b'<!doctype')) and 'GYO_EXAM' not in text,(n,route,status,text[:200])
  assert ('시험지로 시작' if n>=819 else '이전 답안 서식') in text,(n,route,text)
  return text
 with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:res=list(pool.map(check,[(n,route) for n in ids for route in routes]))
 assert len(set(res))==2,len(set(res))
 print(json.dumps({'rawTemplates':len(ids),'routes':len(routes),'denied':len(res),'messages':len(set(res))}))
finally:
 p.terminate()
 try:p.wait(timeout=10)
 except subprocess.TimeoutExpired:p.kill();p.wait()

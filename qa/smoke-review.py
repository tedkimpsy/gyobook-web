# Local review smoke: subprocess and localhost only, no outbound document uploads.
import os,sys,subprocess,tempfile,socket,urllib.request,time,json
from pathlib import Path
import pymupdf
root=Path(__file__).resolve().parents[1]
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
env={**os.environ,'PORT':str(port),'GYO_PORTABLE':'1','GYO_JOB_MODE':'portable','GYO_PORTABLE_LOCAL_BROWSER':'1','GYO_PYTHON':sys.executable}
node=env.get('GYO_NODE','node')
proc=subprocess.Popen([node,'server.mjs'],cwd=root,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
base=f'http://127.0.0.1:{port}'
try:
 for _ in range(100):
  try:
   with urllib.request.urlopen(base+'/api/features',timeout=1) as r:assert r.status==200
   break
  except Exception:time.sleep(.2)
 else:raise RuntimeError('App did not start')
 cases=[('geometry','/api/pdf?wrap=keep'),('protected-exam','/api/exam-pdf?edition=student&wrap=keep'),('signed-chart','/api/pdf?wrap=keep'),('formulas20','/api/pdf?wrap=keep')]
 with tempfile.TemporaryDirectory(prefix='gyobook-qa-') as td:
  out=[]
  for name,route in cases:
   data=(root/'qa'/(name+'.gyo')).read_bytes()
   with urllib.request.urlopen(urllib.request.Request(base+route,data=data,method='POST'),timeout=120) as r:pdf=r.read()
   d=pymupdf.open(stream=pdf,filetype='pdf');text='\n'.join(p.get_text() for p in d)
   assert len(d)>0
   if name=='protected-exam':assert 'SECRET' not in text and 'WHY' not in text
   if name=='signed-chart':assert all(v in text for v in ['−35','−100','−50','+50','+100'])
   if name=='formulas20':assert len(d)==6 and 'Formula 22' in text
   for i,p in enumerate(d):p.get_pixmap(dpi=300).save(str(Path(td)/(name+f'-{i+1}.png')))
   out.append({'case':name,'pages':len(d),'sizeMM':[[p.rect.width*25.4/72,p.rect.height*25.4/72]for p in d]})
  print(json.dumps(out,ensure_ascii=True,indent=2))
finally:
 proc.terminate()
 try:proc.wait(timeout=10)
 except subprocess.TimeoutExpired:proc.kill();proc.wait()

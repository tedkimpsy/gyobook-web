from pathlib import Path
import os,sys,json,socket,subprocess,urllib.request,urllib.error,time
import pymupdf
ROOT=Path(__file__).resolve().parents[1];FIX=ROOT/'qa/workbook34';OUT=Path(os.environ.get('GYO_QA_OUT',ROOT/'qa-output/workbook34'));OUT.mkdir(parents=True,exist_ok=True)
with socket.socket() as sock:sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
url='http://127.0.0.1:'+str(port);env=dict(os.environ,PORT=str(port),GYO_PORTABLE='1',GYO_JOB_MODE='portable',GYO_PORTABLE_LOCAL_BROWSER='1',GYO_PYTHON=sys.executable)
flags={'creationflags':subprocess.CREATE_NO_WINDOW} if os.name=='nt' else {};srv=subprocess.Popen(['node','server.mjs'],cwd=ROOT,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,**flags)
def post(path,raw):
 try:
  with urllib.request.urlopen(urllib.request.Request(url+path,data=raw,method='POST'),timeout=180) as x:return x.status,x.read()
 except urllib.error.HTTPError as x:return x.code,x.read()
try:
 for _ in range(180):
  try:urllib.request.urlopen(url+'/api/features',timeout=.7);break
  except OSError:time.sleep(.2)
 else:raise RuntimeError('server readiness')
 source=FIX/'ordinary16.gyo';raw=source.read_bytes();expected=json.loads((FIX/'expected-native-marker-pages.json').read_text('utf8'));results=[]
 for row in expected:
  mode=row['edition'];code,pdf=post('/api/workbook-pdf?edition='+mode+'&wrap=keep',raw);assert code==200,(mode,code,pdf[:300])
  d=pymupdf.open(stream=pdf,filetype='pdf');pages=[''.join(x.get_text().split()) for x in d];markers={k:[i+1 for i,t in enumerate(pages) if k in t] for k in row['markers']};assert len(d)==row['pages']==row['nativePages'] and markers==row['markers'],(mode,markers,row)
  (OUT/(mode+'.pdf')).write_bytes(pdf);results.append({'edition':mode,'pages':len(d),'markerPagesExact':True})
 for path in ('/api/pdf','/api/exam-pdf?edition=student'):assert post(path,raw)[0]==400
 assert post('/api/workbook-pdf?edition=student',(ROOT/'templates/819.gyo').read_bytes())[0]==400
 assert source.read_bytes()==raw
 print(json.dumps({'nativeComparison':results,'sourceBytesExact':True,'rawAndBypassDenied':True}))
finally:srv.terminate();srv.wait()

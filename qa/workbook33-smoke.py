from pathlib import Path
import json,os,sys,time,socket,subprocess,urllib.request,urllib.error
import pymupdf
ROOT=Path(__file__).resolve().parents[1]
FIX=ROOT/'qa/workbook33'
OUT=Path(os.environ.get('GYO_QA_OUT',ROOT/'qa-output/workbook33'));OUT.mkdir(parents=True,exist_ok=True)
expected={row[0]:row for row in json.loads((FIX/'expected-native-marker-pages.json').read_text(encoding='utf8'))}
with socket.socket() as sock:sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
url='http://127.0.0.1:'+str(port)
env=dict(os.environ,PORT=str(port),GYO_PORTABLE='1',GYO_JOB_MODE='portable',GYO_PORTABLE_LOCAL_BROWSER='1',GYO_PYTHON=sys.executable)
flags={'creationflags':subprocess.CREATE_NO_WINDOW} if os.name=='nt' else {}
srv=subprocess.Popen(['node','server.mjs'],cwd=ROOT,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,**flags)
def post(path,raw):
 try:
  with urllib.request.urlopen(urllib.request.Request(url+path,data=raw,method='POST'),timeout=180) as x:return x.status,x.read()
 except urllib.error.HTTPError as x:return x.code,x.read()
try:
 for _ in range(180):
  try:urllib.request.urlopen(url+'/api/features',timeout=.7);break
  except OSError:time.sleep(.2)
 else:raise RuntimeError('server readiness')
 count=0
 for file in sorted(FIX.glob('*.gyo')):
  raw=file.read_bytes()
  for mode in ('document','student','key'):
   name=file.stem+'-'+mode;want=expected[name];code,pdf=post('/api/workbook-pdf?edition='+mode+'&wrap=keep',raw);assert code==200,(name,code,pdf[:300])
   d=pymupdf.open(stream=pdf,filetype='pdf');pages=[''.join(p.get_text().split()) for p in d];actual={k:[i+1 for i,t in enumerate(pages) if k in t] for k in want[2]}
   assert actual==want[2] and len(d)==want[1],(name,actual,want)
   (OUT/(name+'.pdf')).write_bytes(pdf);count+=1
  for path in ('/api/pdf','/api/exam-pdf?edition=student'):
   code,_=post(path,raw);assert code==400,(file,path,code)
  assert file.read_bytes()==raw
 q=(ROOT/'templates/819.gyo').read_bytes();code,_=post('/api/workbook-pdf?edition=student',q);assert code==400
 print(json.dumps({'native_marker_page_cases':count,'raw_question_denied':True,'ordinary_and_exam_bypass_denied':True,'fixture_sources_unchanged':True}))
finally:srv.terminate();srv.wait()

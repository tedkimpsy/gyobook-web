from pathlib import Path
import os,sys,json,socket,subprocess,urllib.request,urllib.error,time
import pymupdf
ROOT=Path(__file__).resolve().parents[1];FIX=ROOT/'qa/body-clip341';OUT=Path(os.environ.get('GYO_QA_OUT',ROOT/'qa-output/body-clip341'));OUT.mkdir(parents=True,exist_ok=True)
with socket.socket() as sock:sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
url='http://127.0.0.1:'+str(port);env=dict(os.environ,PORT=str(port),GYO_PORTABLE='1',GYO_JOB_MODE='portable',GYO_PORTABLE_LOCAL_BROWSER='1',GYO_PYTHON=sys.executable)
flags={'creationflags':subprocess.CREATE_NO_WINDOW} if os.name=='nt' else {};srv=subprocess.Popen(['node','server.mjs'],cwd=ROOT,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,**flags)
def post(raw):
 try:
  with urllib.request.urlopen(urllib.request.Request(url+'/api/pdf?wrap=keep',data=raw,method='POST'),timeout=180) as x:return x.status,x.read()
 except urllib.error.HTTPError as x:return x.code,x.read()
try:
 for _ in range(180):
  try:urllib.request.urlopen(url+'/api/features',timeout=.7);break
  except OSError:time.sleep(.2)
 else:raise RuntimeError('server readiness')
 old=(FIX/'invalid-restored.gyo').read_bytes();code,msg=post(old);assert code==400,(code,msg[:300])
 p=FIX/'repaired.gyo';raw=p.read_bytes();code,pdf=post(raw);assert code==200,(code,pdf[:300]);d=pymupdf.open(stream=pdf,filetype='pdf');assert len(d)==3
 src=json.loads(subprocess.check_output(['node','--input-type=module','-e','import fs from "node:fs";import{openGyo}from"./public/gyo.mjs";let d=openGyo(fs.readFileSync("qa/body-clip341/repaired.gyo"));console.log(JSON.stringify(Array.from({length:d.pages},(_,p)=>d.items.filter(e=>e.page===p&&e.kind===0).map(e=>e.text).join(""))))'],cwd=ROOT).decode('utf8'))
 norm=lambda x:''.join(x.split());counts=[]
 for i,pg in enumerate(d):
  actual=norm(pg.get_text());wanted=norm(src[i]);folio=str(i+1).zfill(2);assert actual==wanted or actual==wanted+folio,(i,len(actual),len(wanted))
  counts.append(len(wanted));pg.get_pixmap(dpi=300).save(OUT/f'repaired-{i+1}-300dpi.png')
 assert counts==[1768,1768,884] and p.read_bytes()==raw and (FIX/'invalid-restored.gyo').read_bytes()==old
 (OUT/'repaired.pdf').write_bytes(pdf);print(json.dumps({'invalidOldSourceDenied':True,'repairedPages':len(d),'exactNonspaceCounts':counts,'total':sum(counts),'sourceBytesExact':True}))
finally:srv.terminate();srv.wait()

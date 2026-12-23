from pathlib import Path
from playwright.sync_api import sync_playwright
import os,subprocess,time,urllib.request,socket,sys,json,hashlib,pymupdf
root=Path(__file__).resolve().parents[1];out=root/'qa-output'/'r0431';out.mkdir(parents=True,exist_ok=True)
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
url=f'http://127.0.0.1:{port}';env={**os.environ,'PORT':str(port),'GYO_PORTABLE':'1','GYO_JOB_MODE':'portable','GYO_PORTABLE_LOCAL_BROWSER':'1','GYO_PYTHON':sys.executable};srv=subprocess.Popen([env.get('GYO_NODE','node'),'server.mjs'],cwd=root,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
 for _ in range(100):
  try:urllib.request.urlopen(url+'/api/features',timeout=.6);break
  except OSError:time.sleep(.2)
 else:raise RuntimeError('server startup')
 m=json.loads((root/'assets/clinical-corrected/manifest.json').read_text('utf8'));assert len(m['variants'])==22
 for n,c in m['variants'].items():
  with urllib.request.urlopen(url+'/api/templates/'+n,timeout=20) as x:assert hashlib.sha256(x.read()).hexdigest()==c['correctedSha256']
 print('corrected clinical route 22/22',flush=True)
 with sync_playwright() as pw:
  opts={'headless':True}
  if env.get('GYO_CHROME'):opts['executable_path']=env['GYO_CHROME']
  elif os.name=='nt':opts['channel']='chrome'
  else:opts['args']=['--no-sandbox']
  b=pw.chromium.launch(**opts);results=[];errors=[]
  for cmd,code in [(640,'V05'),(643,'V08'),(645,'V10'),(650,'V15')]:
   page=b.new_page(viewport={'width':1440,'height':900},accept_downloads=True);page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept());page.goto(url);page.wait_for_function("!document.body.classList.contains('is-starting')");page.locator('#file').set_input_files(root/'qa/r0431-base-172.gyo');page.wait_for_timeout(400);page.keyboard.press('/');page.wait_for_selector('.native-slash-search');page.locator('.native-slash-search').fill(code);page.locator(f'.native-slash-row[data-native-id="{cmd}"]').click();page.wait_for_selector('.slash-slot-label');page.get_by_label('삽입할 단').select_option('0');page.wait_for_timeout(250)
   options=page.locator('.slash-native-variant');assert options.count()==3 and all(q.is_enabled() for q in options.all())
   page.screenshot(path=out/(code+'-chooser.png'));options.nth(2).click();page.locator('#confirm').click();page.wait_for_selector('.slash-slot-label',state='hidden')
   with page.expect_download() as dl:page.locator('#save').click()
   g=out/(code+'.gyo');dl.value.save_as(g);res=page.request.post(url+'/api/pdf?wrap=keep',data=g.read_bytes(),timeout=120000);assert res.ok,res.text();pdf=out/(code+'.pdf');pdf.write_bytes(res.body());d=pymupdf.open(pdf);assert len(d)>0;d[0].get_pixmap(dpi=300).save(out/(code+'-300dpi.png'));results.append({'code':code,'three_choices':True,'corrected_insert':True,'pages':len(d)});page.close()
  assert not errors,errors;print(json.dumps({'results':results,'errors':errors}));b.close()
finally:
 srv.terminate()
 try:srv.wait(timeout=10)
 except subprocess.TimeoutExpired:srv.kill();srv.wait()

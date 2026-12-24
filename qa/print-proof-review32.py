from pathlib import Path
import os,sys,subprocess,socket,time,urllib.request,base64,json,pymupdf
from playwright.sync_api import sync_playwright
from PIL import Image
import numpy as np
r=Path(__file__).resolve().parents[1];out=r/'qa-output'/'print32';out.mkdir(parents=True,exist_ok=True)
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
url=f'http://127.0.0.1:{port}';env={**os.environ,'PORT':str(port),'GYO_PORTABLE':'1','GYO_JOB_MODE':'portable','GYO_PORTABLE_LOCAL_BROWSER':'1','GYO_PYTHON':sys.executable}
srv=subprocess.Popen([env.get('GYO_NODE','node'),'server.mjs'],cwd=r,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
 for _ in range(100):
  try:urllib.request.urlopen(url+'/api/features',timeout=.6);break
  except OSError:time.sleep(.2)
 else:raise RuntimeError('server startup failed')
 with sync_playwright() as w:
  opts={'headless':True}
  if env.get('GYO_CHROME'):opts['executable_path']=env['GYO_CHROME']
  elif os.name=='nt':opts['channel']='chrome'
  else:opts['args']=['--no-sandbox']
  b=w.chromium.launch(**opts);p=b.new_page(viewport={'width':1440,'height':900},accept_downloads=True);errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.goto(url);p.wait_for_function("!document.body.classList.contains('is-starting')")
  p.locator('#file').set_input_files(r/'qa/geometry.gyo');p.wait_for_function("document.querySelectorAll('#pages button').length===2");p.locator('#pdf').click();p.get_by_role('button',name='바로 내보내기',exact=True).click();p.get_by_text('인쇄용 고급 설정',exact=True).click()
  p.get_by_label('텍스트 및 도형').select_option('raster');p.get_by_label('쪽 범위',exact=False).fill('2');p.get_by_label('재단선 표시',exact=True).check();p.get_by_label('원본 재단 여백 3 mm 유지',exact=True).check()
  p.get_by_text('선택한 출력 사전 점검',exact=True).click();p.wait_for_function("document.querySelector('#modal-body pre')?.textContent.includes('source_pdf_preflight')",timeout=180000);pre=json.loads(p.locator('#modal-body pre').inner_text());assert len(pre['pages'])==1 and len(pre['source_pdf_preflight']['pages'])==2 and pre['output_mode']=='raster'
  p.get_by_text('300 DPI 출력 미리보기',exact=True).click();p.wait_for_function("document.querySelector('.proof-viewport img')?.naturalWidth>0",timeout=120000);assert p.locator('.proof-toolbar strong').inner_text().replace(' ','')=='1/1'
  proof=out/'selected-proof.png';proof.write_bytes(base64.b64decode(p.locator('.proof-viewport img').get_attribute('src').split(',')[1]));p.locator('.proof-toolbar').get_by_text('닫기',exact=True).click()
  with p.expect_download(timeout=120000) as dl:p.locator('#confirm').click()
  dest=out/'selected-export.pdf';dl.value.save_as(dest);d=pymupdf.open(dest);assert len(d)==1 and abs(d[0].mediabox.width*25.4/72-315)<.001 and abs(d[0].mediabox.height*25.4/72-228)<.001;pix=d[0].get_pixmap(dpi=300,alpha=False);pix.save(out/'selected-export.png')
  a=np.asarray(Image.open(proof).convert('RGB'));z=np.asarray(Image.open(out/'selected-export.png').convert('RGB'));assert a.shape==z.shape and np.array_equal(a,z);assert not errs,errs
  print(json.dumps({'sourcePages':2,'selectedPages':1,'mediaMM':[315,228],'pixels':[pix.width,pix.height],'differentPixels':0,'errors':errs}));b.close()
finally:
 srv.terminate()
 try:srv.wait(timeout=10)
 except subprocess.TimeoutExpired:srv.kill();srv.wait()

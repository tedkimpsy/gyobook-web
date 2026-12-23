from pathlib import Path
import os,subprocess,time,urllib.request,json,pymupdf as fitz,socket,hashlib,sys,traceback
from playwright.sync_api import sync_playwright
r=Path(__file__).resolve().parents[1];ev=r/'qa';base=r;phase='current';out=r/'qa-output'/'metadata-placement';out.mkdir(parents=True,exist_ok=True)
ss=socket.socket();ss.bind(('127.0.0.1',0));port=ss.getsockname()[1];ss.close();url=f'http://127.0.0.1:{port}';env=dict(os.environ,PORT=str(port),GYO_PORTABLE='1',GYO_JOB_MODE='portable',GYO_PRINT_BROWSER='playwright');results=[];errors=[]
with (out/'server.log').open('wb') as log:
 srv=subprocess.Popen([os.environ.get('GYO_NODE','node'),'server.mjs'],cwd=base,env=env,stdout=log,stderr=log,**({'creationflags':subprocess.CREATE_NO_WINDOW} if os.name=='nt' else {}))
 try:
  for _ in range(100):
   try:urllib.request.urlopen(url+'/api/features',timeout=1);break
   except:time.sleep(.3)
  else:raise RuntimeError('server not ready')
  with sync_playwright() as pw:
   opts={'headless':True,'args':['--disable-gpu','--no-proxy-server']};opts.update({'executable_path':os.environ['GYO_CHROME']} if os.environ.get('GYO_CHROME') else {'channel':'chrome'} if os.name=='nt' else {});browser=pw.chromium.launch(**opts)
   def openpage():
    pg=browser.new_page(viewport={'width':1600,'height':1050},accept_downloads=True);pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('dialog',lambda d:d.accept());pg.goto(url);pg.wait_for_function("!document.body.classList.contains('is-starting')",timeout=90000);pg.set_default_timeout(10000);return pg
   def save(pg,path):
    with pg.expect_download() as dl:pg.locator('#save').click()
    dl.value.save_as(str(path));return path
   def closemodal(pg):pg.locator('#modal').wait_for(state='hidden',timeout=25000)
   for name in ['shape','image','genogram']:
    for typ in ['table','mindmap','clinical','gallery']:
     key=name+'-'+typ;
     if len(sys.argv)>1 and key not in sys.argv[1:]:continue
     f=ev/('metadata-'+name+'-origin.gyo');pg=openpage();rec={'origin':name,'target':typ};
     try:
      pg.locator('#file').set_input_files(str(f));pg.wait_for_selector('#paper .element');pg.wait_for_timeout(250)
      if typ=='table':
       pg.locator('[data-add=table]').click();pg.get_by_label('셀 1,1',exact=True).fill('메타 검수 표');pg.get_by_label('셀 1,2',exact=True).fill('두 번째');pg.locator('#confirm').click()
      elif typ=='mindmap':
       pg.locator('[data-add=mindmap]').click();pg.wait_for_selector('.mindmap-row');pg.locator('#confirm').click()
      else:
       (pg.locator('[data-add=clinical]') if typ=='clinical' else pg.locator('#templates')).click();pg.wait_for_selector('.gallery-layout');tid='900' if typ=='clinical' else '527';pg.locator(f'.gallery-layout .catalog button[data-template-id="{tid}"]').click();pg.wait_for_selector('.template-paper .element');pg.wait_for_timeout(300);rec['notice']=pg.locator('.placement-notice').inner_text();rec['disabled']=pg.locator('#confirm').is_disabled();
       if not rec['disabled']:pg.locator('#confirm').click()
      pg.wait_for_timeout(350);rec['success']=not pg.locator('#modal').evaluate('(e)=>e.open');rec['error']=pg.locator('#modal-error').inner_text() if pg.locator('#modal-error').is_visible() else ''
      pg.screenshot(path=out/(key+'-result.png'))
      if rec['success']:
       dest=save(pg,out/(key+'.gyo'));pg.locator('#file').set_input_files(str(dest));pg.wait_for_timeout(350);second=save(pg,out/(key+'-reopen.gyo'));rec['reopen_exact']=dest.read_bytes()==second.read_bytes();assert rec['reopen_exact'];resp=pg.request.post(url+'/api/pdf',data=dest.read_bytes(),timeout=120000);assert resp.ok,resp.text();pdf=out/(key+'.pdf');pdf.write_bytes(resp.body());withpdf=fitz.open(pdf);rec['pdf_pages']=len(withpdf);rec['image_count']=sum(len(x.get_image_info()) for x in withpdf);rec['drawing_count']=sum(len(x.get_drawings()) for x in withpdf);rec['text']=[x.get_text() for x in withpdf];
       for j,pp in enumerate(withpdf):pp.get_pixmap(dpi=300,alpha=False).save(out/(key+f'-p{j+1}-300dpi.png'))
      elif pg.locator('#modal').evaluate('(e)=>e.open'):
       pg.locator('#modal-close').click();unchanged=save(pg,out/(key+'-unchanged.gyo'));rec['original_exact']=f.read_bytes()==unchanged.read_bytes()
     except Exception as e:
      rec['exception']=str(e);traceback.print_exc();pg.screenshot(path=out/(key+'-exception.png'))
     finally:results.append(rec);print(key,{k:v for k,v in rec.items() if k not in ('text','notice','error')},flush=True);pg.close();(out/'results.json').write_text(json.dumps({'phase':phase,'results':results,'js_errors':errors},ensure_ascii=False,indent=2),encoding='utf8')
   browser.close()
   assert not errors and all(x.get('success') and x.get('reopen_exact') for x in results), results
 finally:srv.terminate();srv.wait(timeout=10)
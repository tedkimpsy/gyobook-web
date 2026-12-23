from pathlib import Path
import os,subprocess,urllib.request,urllib.error,socket,time,json,zipfile,io,hashlib,pymupdf,numpy
from playwright.sync_api import sync_playwright
r=Path(__file__).parent;root=Path(os.environ['GYO_ROOT']).resolve();out=r/'integrated35-proof';out.mkdir(exist_ok=True)
with socket.socket() as sock:sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
url=f'http://127.0.0.1:{port}';env=dict(os.environ,PORT=str(port),GYO_PORTABLE='1',GYO_JOB_MODE='portable',GYO_PORTABLE_LOCAL_BROWSER='1')
srv=subprocess.Popen(['node','server.mjs'],cwd=root,env=env,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
def post(path,raw):
 try:
  with urllib.request.urlopen(urllib.request.Request(url+path,data=raw,method='POST'),timeout=150) as x:return x.status,x.read(),x.headers['Content-Type']
 except urllib.error.HTTPError as x:return x.code,x.read(),x.headers['Content-Type']
try:
 for _ in range(150):
  try:urllib.request.urlopen(url+'/api/features',timeout=.6);break
  except OSError:time.sleep(.2)
 else:raise RuntimeError('readiness')
 g=r/'ordinary.gyo';raw=g.read_bytes();code,b,mime=post('/api/typst-source',raw);assert code==200,(code,b[:500]);assert 'application/zip' in mime
 p=out/'source.zip';p.write_bytes(b);z=zipfile.ZipFile(io.BytesIO(b));assert z.testzip() is None
 names=z.namelist();print('ZIP',len(b),names,flush=True);assert 'document.typ' in names and 'native-proof.pdf' in names and 'fonts/Pretendard-OFL.txt' in names
 assert z.read('images/picture-0001.png')==(r/'image.png').read_bytes()
 assert 'Editable text 123' in z.read('document.typ').decode()
 n=pymupdf.open(r/'proof/native.pdf');d=pymupdf.open(stream=z.read('native-proof.pdf'),filetype='pdf');assert len(n)==len(d)==3
 diffs=[]
 for i,(x,y) in enumerate(zip(n,d)):
  a=x.get_pixmap(dpi=300,alpha=False);bb=y.get_pixmap(dpi=300,alpha=False);aa=numpy.frombuffer(a.samples,dtype=numpy.uint8).reshape(-1,3);cc=numpy.frombuffer(bb.samples,dtype=numpy.uint8).reshape(-1,3);diffs.append(int((aa!=cc).any(axis=1).sum()));bb.save(out/f'compiled-{i+1}-300dpi.png')
 assert diffs==[0,0,0],diffs;print('native exact 300dpi',diffs,flush=True)
 unpack=out/'unpacked';unpack.mkdir(exist_ok=True)
 for name in names:
  target=unpack/name;assert target.resolve().is_relative_to(unpack.resolve());target.parent.mkdir(exist_ok=True,parents=True);target.write_bytes(z.read(name))
 q=unpack/'document.typ';s=q.read_text('utf8');q.write_text(s.replace('한글 원고 검수 1','편집된 원고 1'),'utf8');c=subprocess.run([os.getenv('GYO_TYPST','typst'),'compile','--font-path',str(unpack/'fonts'),'--ignore-system-fonts',str(q),str(unpack/'edited.pdf')],capture_output=True);assert c.returncode==0,c.stderr;assert '편집된원고1' in ''.join(pymupdf.open(unpack/'edited.pdf')[0].get_text().split())
 for f in [root/'templates/819.gyo',root/'templates/228.gyo',root/'templates/531.gyo',root/'qa/protected-exam.gyo',root/'qa/signed-chart.gyo']:
  if f.exists():
   code,b,_=post('/api/typst-source',f.read_bytes());assert code==400,(f,code,b[:100])
 print('editable recompile and protected/unsupported rejected',flush=True)
 with sync_playwright() as w:
  browser=w.chromium.launch(headless=True,**({'executable_path':os.environ['GYO_TEST_CHROMIUM']} if os.getenv('GYO_TEST_CHROMIUM') else {'channel':'chrome'}));page=browser.new_page(viewport={'width':1366,'height':768},accept_downloads=True);errs=[];page.on('pageerror',lambda e:errs.append(str(e)));page.goto(url);page.wait_for_function("!document.body.classList.contains('is-starting')");page.locator('#file').set_input_files(str(g));page.locator('.paper .element').first.wait_for();page.wait_for_timeout(500)
  page.locator('#commands').click();page.locator('.gcp-search input').fill('Typst');row=page.locator('.gcp-row[data-command-id="6"]');assert row.get_attribute('aria-disabled')=='false';row.click();page.locator('#modal').wait_for();page.screenshot(path=str(out/'source-ui.png'))
  with page.expect_download(timeout=120000) as dl:page.locator('#confirm').click()
  path=out/'browser-source.zip';dl.value.save_as(path);zz=zipfile.ZipFile(path);assert zz.testzip() is None and zz.read('document.typ')==z.read('document.typ');assert not errs,errs
  print('actual UI command6 ZIP download, exact source, JS0',flush=True);browser.close()
 assert g.read_bytes()==raw
finally:srv.terminate();srv.wait()

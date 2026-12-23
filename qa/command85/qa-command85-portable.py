from pathlib import Path
import os,subprocess,socket,urllib.request,time,zipfile,json,tempfile
from playwright.sync_api import sync_playwright
p=Path(__file__).parent;root=Path(os.environ['GYO_ROOT']).resolve();out=p/'qa-browser85-output';out.mkdir(exist_ok=True);source=p/'typst-seed.gyo';raw=source.read_bytes()
with socket.socket()as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
url=f'http://127.0.0.1:{port}';srv=subprocess.Popen(['node','server.mjs'],cwd=root,env=dict(os.environ,PORT=str(port),GYO_PORTABLE='1',GYO_JOB_MODE='portable',GYO_PORTABLE_LOCAL_BROWSER='1'),creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
try:
 for _ in range(150):
  try:urllib.request.urlopen(url+'/api/features',timeout=.6);break
  except OSError:time.sleep(.2)
 else:raise RuntimeError('startup')
 with sync_playwright()as w:
  profile=tempfile.mkdtemp(prefix='gyobook-typst-qa-');brargs={'executable_path':os.environ['GYO_TEST_CHROMIUM']} if os.getenv('GYO_TEST_CHROMIUM') else {'channel':'chrome'};ctx=w.chromium.launch_persistent_context(profile,headless=True,viewport={'width':1440,'height':1000},accept_downloads=True,**brargs);q=ctx.pages[0];errs=[];q.on('pageerror',lambda e:errs.append(str(e)));q.goto(url);q.wait_for_function("!document.body.classList.contains('is-starting')")
  def command(i):
   q.locator('#commands').click();q.locator('.gcp-search input').fill('Typst');row=q.locator(f'.gcp-row[data-command-id="{i}"]');assert row.get_attribute('aria-disabled')=='false';row.click();q.locator('#modal').wait_for()
  command(85);assert '저장된 서식이 없습니다.' in q.locator('#modal').text_content();q.locator('#confirm').click();q.locator('#file').set_input_files(str(source));q.locator('.paper .element').first.wait_for();command(6);q.locator('#typst-library-save').check();q.locator('#confirm').click();q.locator('#modal').wait_for(state='hidden',timeout=150000);command(85);q.screenshot(path=str(out/'browser-typst-library.png'));assert '.zip' in q.locator('#modal').text_content()
  with q.expect_download()as dl:q.get_by_role('button',name='ZIP 저장',exact=True).click()
  z=out/'browser-managed.zip';dl.value.save_as(z);f=zipfile.ZipFile(z);assert f.testzip()is None and 'document.typ'in f.namelist()and 'native-proof.pdf'in f.namelist();q.locator('#confirm').click();ctx.close();ctx=w.chromium.launch_persistent_context(profile,headless=True,viewport={'width':1440,'height':1000},accept_downloads=True,**brargs);q=ctx.pages[0];q.on('pageerror',lambda e:errs.append(str(e)));q.goto(url);q.wait_for_function("!document.body.classList.contains('is-starting')");command(85);assert '.zip' in q.locator('#modal').text_content();q.locator('#confirm').click();q.locator('#file').set_input_files(str(source));q.locator('.paper .element').first.wait_for();command(6);q.locator('#typst-library-save').check();q.locator('#confirm').click();q.locator('#modal-error').wait_for(timeout=150000);assert '같은 이름' in q.locator('#modal-error').text_content();q.locator('#cancel').click();assert not errs,errs;assert source.read_bytes()==raw;ctx.close();print('actual browser local library empty, save, download actual valid source ZIP, browser process restart retained, duplicate denied, JS0')
finally:srv.terminate();srv.wait()

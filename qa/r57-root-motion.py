import os,sys,time,json,socket,subprocess,urllib.request,pathlib
from playwright.sync_api import sync_playwright
R=pathlib.Path(__file__).resolve().parents[1]; O=R/'qa-output'/'r57-motion';O.mkdir(parents=True,exist_ok=True)
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
url=f'http://127.0.0.1:{port}';env={**os.environ,'PORT':str(port),'GYO_PORTABLE':'1','GYO_JOB_MODE':'portable','GYO_PORTABLE_LOCAL_BROWSER':'1','GYO_PYTHON':sys.executable}
log=(O/'server.log').open('w');srv=subprocess.Popen(['node','server.mjs'],cwd=R,env=env,stdout=log,stderr=subprocess.STDOUT,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
fixture=R/'qa'/'metadata-shape-origin.gyo'; original=fixture.read_bytes(); results=[]
def geometry(b):
 t=b.decode('utf-16le').splitlines()[1].split(); return [float(x) for x in t[2:6]]
try:
 for j in range(100):
  try:urllib.request.urlopen(url+'/api/features',timeout=1);break
  except OSError:time.sleep(.3)
 else:raise RuntimeError('server unavailable')
 with sync_playwright() as w:
  b=w.chromium.launch(channel='chrome',headless=True,args=['--disable-gpu','--disable-crash-reporter','--no-proxy-server'])
  for dpr in [1,2]:
   p=b.new_page(viewport={'width':1600,'height':1000},device_scale_factor=dpr,accept_downloads=True);err=[];p.on('pageerror',lambda e:err.append(str(e)));p.goto(url);p.wait_for_function("!document.body.classList.contains('is-starting')")
   for zoom in [100,125,150,200]:
    p.locator('#file').set_input_files(fixture);p.wait_for_function("document.querySelectorAll('#pages button').length===1");p.locator('#free').click();p.locator('#zoom').select_option(str(zoom));item=p.locator('#paper [data-index="0"]').first;item.scroll_into_view_if_needed();r=item.bounding_box(); assert r and r['width']>20
    # real pointer drag towards left margin (19mm); CSS scale measured from the object's width
    x,y=r['x']+r['width']/2,r['y']+r['height']/2;g=geometry(original);s=r['width']/g[2];dx=(19-g[0])*s+0.7/dpr
    p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+dx,y,steps=8);p.wait_for_timeout(70);guide=p.locator('.magnet-guide').count();p.mouse.up();p.wait_for_timeout(100)
    with p.expect_download(timeout=30000) as dl:p.locator('#save').click()
    dest=O/f'dpr{dpr}-zoom{zoom}.gyo';dl.value.save_as(dest);after=geometry(dest.read_bytes());assert abs(after[0]-19)<.025,(dpr,zoom,guide,g,after)
    assert abs(after[2]-g[2])<1e-5 and abs(after[3]-g[3])<1e-5,(g,after)
    p.keyboard.press('Control+z');p.wait_for_timeout(80)
    with p.expect_download(timeout=30000) as dl:p.locator('#save').click()
    u=O/'undo.gyo';dl.value.save_as(u);assert geometry(u.read_bytes())==g,(dpr,zoom,geometry(u.read_bytes()),g)
    p.keyboard.press('Control+y');p.wait_for_timeout(80)
    with p.expect_download(timeout=30000) as dl:p.locator('#save').click()
    red=O/'redo.gyo';dl.value.save_as(red);assert geometry(red.read_bytes())==after
    p.screenshot(path=O/f'dpr{dpr}-zoom{zoom}.png');results.append({'dpr':dpr,'zoom':zoom,'guide':guide,'before':g,'after':after,'geometryUndoRedo':True})
   assert not err,err;p.close()
  b.close()
 finally_dummy=0
 (O/'results.json').write_text(json.dumps(results,indent=2));print(json.dumps(results),flush=True)
finally:
 srv.terminate()
 try:srv.wait(timeout=10)
 except subprocess.TimeoutExpired:srv.kill();srv.wait()
 log.close()
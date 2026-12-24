from pathlib import Path
from playwright.sync_api import sync_playwright
import json,time,subprocess,pymupdf
import os, tempfile
ROOT=Path(__file__).resolve().parents[1]
FIXTURES=ROOT/'qa'/'fixtures'/'r0573'
EVIDENCE=Path(os.environ.get('GYO_MOVE_QA_OUT',Path(tempfile.gettempdir())/'gyo-r0573-qa'))
URL=os.environ.get('GYO_MOVE_QA_URL','http://127.0.0.1:9748')
CHANNEL=os.environ.get('GYO_MOVE_QA_BROWSER','chrome')
def launch(w):
 return w.chromium.launch(headless=True,**({'channel':CHANNEL} if CHANNEL else {}))
p=FIXTURES;o=EVIDENCE/'resize';o.mkdir(parents=True,exist_ok=True);u=URL;S=(ROOT/'qa'/'r0573-move-ui.py').read_text('utf8');exec(S[S.index('def model('):S.index('def stems(')],globals())
with sync_playwright() as w:
 b=launch(w);q=b.new_page(viewport={'width':1500,'height':1000},accept_downloads=True);errs=[];q.on('pageerror',lambda e:errs.append(str(e)));q.on('dialog',lambda d:d.accept());q.goto(u);q.wait_for_function("!document.body.classList.contains('is-starting')");report=[]
 def load():
  q.locator('#file').set_input_files(p/'resize.gyo');q.wait_for_selector('#paper [data-index="0"]');q.wait_for_timeout(150)
  if not q.locator('#free').evaluate('e=>e.classList.contains("active")'):q.locator('#free').click()
 def save(name):
  with q.expect_download(timeout=40000)as d:q.locator('#save').click()
  f=o/(name+'.gyo');d.value.save_as(f);return f,model(f)
 def choose(i):
  n=q.locator('#paper [data-index="'+str(i)+'"]');r=n.bounding_box();q.mouse.click(r['x']+r['width']*.55,r['y']+r['height']*.5);q.wait_for_timeout(120);assert q.locator('[data-resize-direction]').count()==8,(i, q.locator('#inspector').inner_text())
 def move(dir,dx,dy,cancel=False):
  h=q.locator('[data-resize-direction="'+dir+'"]');r=h.bounding_box();x=r['x']+r['width']/2;y=r['y']+r['height']/2;q.mouse.move(x,y);q.mouse.down();q.mouse.move(x+dx,y+dy,steps=10);q.wait_for_timeout(150)
  if cancel:q.keyboard.press('Escape')
  q.mouse.up();q.wait_for_timeout(200)
 def unchanged(a,b):return abs(a-b)<.003
 base=model(p/'resize.gyo')
 for d in ('nw','n','ne','e','se','s','sw','w'):
  load();choose(0);q.screenshot(path=o/(d+'-selected.png'));dx=-16 if 'w'in d else 16 if 'e'in d else 0;dy=-12 if 'n'in d else 12 if 's'in d else 0;move(d,dx,dy);f,m=save(d);a=base['items'][0];z=m['items'][0];assert z['w']>a['w'] if dx else unchanged(z['w'],a['w']);assert z['h']>a['h'] if dy else unchanged(z['h'],a['h'])
  if 'w'in d:assert unchanged(a['x']+a['w'],z['x']+z['w'])
  elif 'e'in d:assert unchanged(a['x'],z['x'])
  if 'n'in d:assert unchanged(a['y']+a['h'],z['y']+z['h'])
  elif 's'in d:assert unchanged(a['y'],z['y'])
  q.locator('#undo').click();assert save(d+'-undo')[0].read_bytes()==(p/'resize.gyo').read_bytes();report.append({'direction':d,'geometry':{k:z[k]for k in ['x','y','w','h']}})
 load();choose(1);q.screenshot(path=o/'group-handles.png');move('nw',-24,-16);f,m=save('group');a=base['items'][1:3];z=m['items'][1:3];assert len(z)==2 and z[0]['group']==z[1]['group']==1 and z[0]['x']<a[0]['x'] and unchanged(z[1]['x']+z[1]['w'],a[1]['x']+a[1]['w']) and unchanged(z[1]['y']+z[1]['h'],a[1]['y']+a[1]['h']);q.screenshot(path=o/'group-after.png')
 q.locator('#undo').click();assert save('group-undo')[0].read_bytes()==(p/'resize.gyo').read_bytes()
 load();choose(3);move('w',-28,0);f,m=save('image');a=base['items'][3];z=m['items'][3];assert z['w']>a['w'] and unchanged(z['w']/z['h'],a['w']/a['h']);assert unchanged(z['x']+z['w'],a['x']+a['w']);assert unchanged(z['y']+z['h']/2,a['y']+a['h']/2);q.screenshot(path=o/'image-ratio.png')
 load();choose(0);move('nw',-65,-45,True);assert save('cancel')[0].read_bytes()==(p/'resize.gyo').read_bytes()
 load();choose(0);move('nw',-1000,-1000);f,m=save('edge-bound');z=m['items'][0];assert z['x']>=0 and z['y']>=0;assert unchanged(z['x']+z['w'],80) and unchanged(z['y']+z['h'],75)
 q.locator('#file').set_input_files(f);q.wait_for_timeout(220);assert save('reopen')[0].read_bytes()==f.read_bytes()
 assert not errs,errs;(o/'report.json').write_text(json.dumps(dict(directions=report,group=True,imageRatio=True,escape=True,bounds=True,undoRedoReopen=True,errors=errs),ensure_ascii=False,indent=2),'utf8');print('8-direction + group/image ratio + Esc/edge PASS',flush=True);b.close()

from pathlib import Path
from playwright.sync_api import sync_playwright
import json,requests,time,pymupdf,subprocess
import os, tempfile
ROOT=Path(__file__).resolve().parents[1]
FIXTURES=ROOT/'qa'/'fixtures'/'r0573'
EVIDENCE=Path(os.environ.get('GYO_MOVE_QA_OUT',Path(tempfile.gettempdir())/'gyo-r0573-qa'))
URL=os.environ.get('GYO_MOVE_QA_URL','http://127.0.0.1:9748')
CHANNEL=os.environ.get('GYO_MOVE_QA_BROWSER','chrome')
def launch(w):
 return w.chromium.launch(headless=True,**({'channel':CHANNEL} if CHANNEL else {}))
p=FIXTURES;o=EVIDENCE/'safety';o.mkdir(parents=True,exist_ok=True);u=URL;S=(ROOT/'qa'/'r0573-move-ui.py').read_text('utf8');exec(S[S.index('def model('):S.index('def stems(')],globals())
for k in range(100):
 try:
  if requests.get(u+'/api/features',timeout=.5).ok:break
 except:pass
 time.sleep(.3)
with sync_playwright() as w:
 b=launch(w);q=b.new_page(viewport={'width':1500,'height':1000},accept_downloads=True);errors=[];q.on('pageerror',lambda e:errors.append(str(e)));q.on('dialog',lambda d:d.accept());q.goto(u);q.wait_for_function("!document.body.classList.contains('is-starting')")
 def loadf(f):q.locator('#file').set_input_files(f);q.wait_for_timeout(300)
 def save(n):
  with q.expect_download(timeout=40000)as dl:q.locator('#save').click()
  f=o/(n+'.gyo');dl.value.save_as(f);return f
 def hover(i):
  r=q.locator(f'#paper [data-index="{i}"]').bounding_box();q.mouse.move(r['x']+r['width']*.2,r['y']+r['height']*.5);q.wait_for_timeout(150);return r
 # Protected exam: cannot obtain a writing grip or free-drag the complete question.
 f=p/'exam-protected.gyo';loadf(f);r=hover(0);assert not q.locator('.writing-hover-grip:visible').count();q.locator('#free').click();r=hover(0);x=r['x']+r['width']*.2;y=r['y']+r['height']*.5;q.mouse.down();q.mouse.move(x+40,y+60,steps=12);q.mouse.up();q.wait_for_timeout(250);assert save('exam-protected').read_bytes()==f.read_bytes()
 # Real anchored document: linked caption metadata must not be detached or lost.
 f=p/'anchors.gyo';loadf(f);q.locator('#write').click();q.keyboard.press('Escape');q.wait_for_timeout(160);q.mouse.move(460,330);q.wait_for_timeout(150);assert not q.locator('.writing-hover-grip:visible').count()
 assert save('anchors-exact').read_bytes()==f.read_bytes()
 # Long continuous story (81 pages) is not split by ordinary block moves.
 f=p/'linked81.gyo';loadf(f);q.locator('.pagebtn').nth(40).click();r=hover(120);assert not q.locator('.writing-hover-grip:visible').count();assert save('linked-story').read_bytes()==f.read_bytes()
 # Mixed Ctrl-selected free shape + group are moved together (same delta).
 f=p/'resize.gyo';loadf(f);q.locator('#free').click();r=hover(0);q.mouse.click(r['x']+r['width']*.5,r['y']+r['height']*.5);r=hover(1);q.keyboard.down('Control');q.mouse.click(r['x']+r['width']*.5,r['y']+r['height']*.5);q.keyboard.up('Control');q.wait_for_timeout(100);assert q.locator('#paper .multi-selected').count()==3;q.screenshot(path=o/'multi-selected.png');r=hover(0);x=r['x']+r['width']*.5;y=r['y']+r['height']*.5;q.mouse.down();q.mouse.move(x+42,y+32,steps=12);q.mouse.up();q.wait_for_timeout(250);base=model(f);z=model(save('multi-moved'));dx=z['items'][0]['x']-base['items'][0]['x'];dy=z['items'][0]['y']-base['items'][0]['y'];assert dx>1 and dy>1 and all(abs(z['items'][i]['x']-base['items'][i]['x']-dx)<.001 and abs(z['items'][i]['y']-base['items'][i]['y']-dy)<.001 for i in (1,2));assert q.locator('#paper .multi-selected').count()==3;q.screenshot(path=o/'multi-moved.png');q.locator('#undo').click();assert save('multi-undo').read_bytes()==f.read_bytes()
 assert not errors,errors;(o/'result.json').write_text(json.dumps(dict(protectedExam=True,anchorExact=True,linkedStoryExact=True,multiSelected=3,multiMoveSameDelta=True,errors=errors),indent=2));print('PASS protected exam/caption/linked story and multi group',flush=True);b.close()

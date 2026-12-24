from pathlib import Path
from playwright.sync_api import sync_playwright
import json,time,subprocess,requests,pymupdf
import os, tempfile
ROOT=Path(__file__).resolve().parents[1]
FIXTURES=ROOT/'qa'/'fixtures'/'r0573'
EVIDENCE=Path(os.environ.get('GYO_MOVE_QA_OUT',Path(tempfile.gettempdir())/'gyo-r0573-qa'))
URL=os.environ.get('GYO_MOVE_QA_URL','http://127.0.0.1:9748')
CHANNEL=os.environ.get('GYO_MOVE_QA_BROWSER','chrome')
def launch(w):
 return w.chromium.launch(headless=True,**({'channel':CHANNEL} if CHANNEL else {}))
p=FIXTURES;o=EVIDENCE/'move';o.mkdir(parents=True,exist_ok=True);u=URL
def model(f):
 js=r"""import fs from'fs';import{openGyo,itemBlock,itemMeta}from'./public/gyo.mjs';let d=openGyo(fs.readFileSync(process.argv[1]));console.log(JSON.stringify({pages:d.pages,items:d.items.map((e,i)=>({i,page:e.page,group:e.group,x:e.x,y:e.y,w:e.w,h:e.h,data:e.data,text:e.text,kind:e.kind,block:itemBlock(d,i),rows:[...(d.meta.objectMap.get(i)?.values()||[])]})),tail:d.tail}))"""
 return json.loads(subprocess.check_output(['node','--input-type=module','-e',js,str(f)],cwd=ROOT).decode('utf8'))
def stems(m,page=0):return [e['text'][:1] for e in m['items'] if e['page']==page and e['data'].startswith('webflow:')]
def box(m,g):return [e for e in m['items'] if e['group']==g]
for _ in range(120):
 try:
  if requests.get(u+'/api/features',timeout=.5).ok:break
 except:pass
 time.sleep(.3)
with sync_playwright() as w:
 b=launch(w);q=b.new_page(viewport={'width':1500,'height':1000},accept_downloads=True);er=[];q.on('pageerror',lambda e:(er.append(str(e)),print('PAGEERROR',e,flush=True)));q.on('dialog',lambda d:d.accept());q.goto(u);q.wait_for_function("!document.body.classList.contains('is-starting')");q.wait_for_timeout(200)
 def openf(f):
  q.locator('#file').set_input_files(f);q.wait_for_selector('#paper .element[data-index="0"]')
 def save(name):
  with q.expect_download(timeout=40000)as dl:q.locator('#save').click()
  f=o/(name+'.gyo');dl.value.save_as(f);return f,model(f)
 def target(i):return q.locator(f'#paper .element[data-index="{i}"]')
 def pickGrip(i):
  n=target(i);n.scroll_into_view_if_needed();r=n.bounding_box();q.mouse.move(r['x']+r['width']*.2,r['y']+max(2,r['height']*.4));g=q.locator('.writing-hover-grip');g.wait_for(state='visible',timeout=5000);return g
 def drag(grip,dst,suffix):
  a=grip.bounding_box();r=dst.bounding_box() if hasattr(dst,'bounding_box') else dst; x=a['x']+a['width']/2;y=a['y']+a['height']/2;q.mouse.move(x,y,steps=5);q.mouse.down();q.mouse.move(r['x']+r['width']*.52,r['y']+max(2,r['height']*.16),steps=18);q.wait_for_timeout(150);q.screenshot(path=o/(suffix+'-during.png'));q.mouse.up();q.wait_for_timeout(300);q.screenshot(path=o/(suffix+'-after.png'))
 def pdf(tag):
  q.locator('#pdf').click()
  if q.locator('#confirm').filter(has_text='바로 내보내기').is_visible():q.locator('#confirm').click()
  with q.expect_download(timeout=150000) as d:q.locator('#modal button strong').filter(has_text='일반 문서 검토용 PDF').click()
  f=o/(tag+'.pdf');d.value.save_as(f);return f
 openf(p/'mixed2.gyo');a=model(p/'mixed2.gyo');g=pickGrip(3);q.screenshot(path=o/'hover-structured.png');drag(g,target(0),'write-table-group');f,m=save('moved-group');assert m['items'][0]['group']==1,(m,er);assert len(box(m,1))==len(box(a,1));assert sorted(e['text']for e in box(m,1))==sorted(e['text']for e in box(a,1));assert all(round(e['y']-box(m,1)[0]['y'],7)==round(v['y']-box(a,1)[0]['y'],7) and e['w']==v['w'] and e['data']==v['data'] and e['block']==v['block'] for e,v in zip(box(m,1),box(a,1)));q.locator('#undo').click();assert save('undo')[0].read_bytes()==(p/'mixed2.gyo').read_bytes();q.locator('#redo').click();assert save('redo')[0].read_bytes()==f.read_bytes()
 # Normal text hover selects/drag without activating edit host.
 i=next(e['i'] for e in m['items']if e['text'].startswith('D '));j=next(e['i']for e in m['items']if e['text'].startswith('A '));drag(pickGrip(i),target(j),'write-body');f2,m2=save('body-move');assert stems(m2)==['D','A','C'],stems(m2)
 # Arrow selection then Alt+Down uses same mutation.
 i=next(e['i']for e in m2['items']if e['text'].startswith('A '));pickGrip(i).click();q.keyboard.press('Alt+ArrowDown');f3,m3=save('keyboard');assert stems(m3)==['D','C','A'],stems(m3)
 # Another page, same frame width; preserve all group records.
 i=next(e['i']for e in m3['items']if e['text'].startswith('D '));drag(pickGrip(i),q.locator('.pagebtn').nth(1),'cross-page');f4,m4=save('cross-page');assert stems(m4,1)==['E','F','D'],stems(m4,1)
 q.locator('#file').set_input_files(f4);q.wait_for_timeout(300);assert save('reopened')[0].read_bytes()==f4.read_bytes();pdf('write-final')
 # Free placement, previously locked imported positive compound -> actual full rigid move.
 q.locator('#file').set_input_files(p/'mixed2.gyo');q.wait_for_timeout(200);q.locator('.pagebtn').first.click();q.locator('#free').click();r=target(3).bounding_box();x=r['x']+r['width']*.3;y=r['y']+r['height']*.5;q.mouse.move(x,y);q.mouse.down();q.mouse.move(x+15,y+220,steps=16);q.mouse.up();q.wait_for_timeout(200);f5,m5=save('free-rigid');old=box(a,1);new=box(m5,1);assert len(old)==len(new)==7 and abs(new[0]['x']-old[0]['x'])>.5 and abs(new[0]['y']-old[0]['y'])>.5,(old,new,er);assert all(v['block']==-u['block'] and v['data']==u['data'] and v['text']==u['text'] and v['w']==u['w'] and v['h']==u['h'] for u,v in zip(old,new));q.screenshot(path=o/'free-rigid.png');q.locator('#undo').click();assert save('free-undo')[0].read_bytes()==(p/'mixed2.gyo').read_bytes();q.locator('#redo').click();assert save('free-redo')[0].read_bytes()==f5.read_bytes();pdf('free-final')
 # Same frame width across two columns, without altering column construction.
 q.locator('#file').set_input_files(p/'two-cols.gyo');q.wait_for_timeout(250);q.locator('#write').click();q.wait_for_timeout(300);q.keyboard.press('Escape');q.wait_for_timeout(150);drag(pickGrip(0),target(2),'two-cols');f6,m6=save('two-cols');assert any(e['x']>100 and e['text']=='왼쪽 첫 문단'for e in m6['items']);assert sorted(e['text']for e in m6['items'])==sorted(e['text']for e in model(p/'two-cols.gyo')['items'])
 result=dict(wholeGroupMove=True,bodyDrag=True,keyboardMove=True,crossPage=True,freeRigid=True,twoColumns=True,undoRedoReopenExact=True,errors=er);assert not er,er;(o/'result.json').write_text(json.dumps(result,indent=2));print(result,flush=True);b.close()

from pathlib import Path
import os,subprocess,socket,urllib.request,time,json,unicodedata,pymupdf
from playwright.sync_api import sync_playwright
r=Path(__file__).parent;root=Path(os.environ['GYO_ROOT']).resolve();source=r/'ordinary.gyo';originalSource=source.read_bytes();out=r/'edit-svg-copy-proof';out.mkdir(exist_ok=True)
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
url=f'http://127.0.0.1:{port}';srv=subprocess.Popen(['node','server.mjs'],cwd=root,env=dict(os.environ,PORT=str(port),GYO_PORTABLE='1',GYO_JOB_MODE='portable',GYO_PORTABLE_LOCAL_BROWSER='1'),creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
 for _ in range(150):
  try:urllib.request.urlopen(url+'/api/features',timeout=.6);break
  except OSError:time.sleep(.2)
 else:raise RuntimeError('startup')
 with sync_playwright() as w:
  b=w.chromium.launch(headless=True,**({'executable_path':os.environ['GYO_TEST_CHROMIUM']} if os.getenv('GYO_TEST_CHROMIUM') else {'channel':'chrome'}));ctx=b.new_context(viewport={'width':1440,'height':1000},accept_downloads=True);ctx.grant_permissions(['clipboard-read','clipboard-write'],origin=url);p=ctx.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.goto(url);p.wait_for_function("!document.body.classList.contains('is-starting')");p.locator('#file').set_input_files(str(source));el=lambda:p.locator('.paper .element[data-index="0"]');el().wait_for();orig=el().text_content();originalPlan=el().get_attribute('data-canonical-plan');assert originalPlan
  def edit():el().dblclick();t=p.locator('.paper textarea').last;t.wait_for();return t
  p.locator('#zoom').select_option('150');p.wait_for_timeout(150);assert el().get_attribute('data-canonical-plan')==originalPlan
  # Actual user selection and clipboard in textarea; composed+decomposed Korean and emoji.
  t=edit();assert t.input_value()==orig
  trial='한글 한 겹받침 값 / office ffi fi / é / 🙂'
  t.fill(trial);t.press('Control+a');t.press('Control+c');copied=p.evaluate('navigator.clipboard.readText()');assert copied==trial,(copied,trial)
  selection=t.evaluate('(e)=>[e.selectionStart,e.selectionEnd,e.value.length]');assert selection==[0,len(trial.encode('utf-16le'))//2,len(trial.encode('utf-16le'))//2]
  t.press('Escape');p.wait_for_timeout(150);assert el().text_content()==orig and el().get_attribute('data-canonical-plan')==originalPlan
  # Actual commit of a ligature and combining Hangul/Latin without emoji
  t=edit();value='한글 한 값 office ffi fi é\n새 문장 둘째 줄';t.fill(value);p.locator('.paper .element[data-index="1"]').click();p.wait_for_timeout(200);assert el().text_content()==value
  plan=el().get_attribute('data-canonical-plan');assert plan
  p.locator('#undo').click();p.wait_for_timeout(150);assert el().text_content()==orig
  p.locator('#redo').click();p.wait_for_timeout(150);assert el().text_content()==value
  p.locator('#zoom').select_option('200');p.wait_for_timeout(150);assert el().get_attribute('data-canonical-plan')==plan
  with p.expect_download() as dl:p.locator('#save').click()
  g=out/'edited.gyo';dl.value.save_as(g);raw=g.read_bytes();actual=json.loads(subprocess.check_output(['node','--input-type=module','-e','import fs from "node:fs";import{openGyo}from"./public/gyo.mjs";let d=openGyo(fs.readFileSync(process.argv[1]));console.log(JSON.stringify(d.items[0].text))',str(g)],cwd=root).decode('utf8'));assert actual==value,(actual,value)
  p.locator('#file').set_input_files(str(g));el().wait_for();p.wait_for_timeout(250);assert el().text_content()==value and el().get_attribute('data-canonical-plan')==plan;p.screenshot(path=str(out/'edited200.png'))
  # Native live writing mode remains a textarea; new document, short multi-paragraph flow.
  p.locator('#new').click();p.wait_for_timeout(300);p.locator('[data-add=text]').click();p.locator('textarea').last.wait_for();t=p.locator('textarea').last;body=('학교상담 사례개념화의 한글 입력과 줄바꿈 검수. 상담자와 내담자의 경험을 살펴봅니다.\n')*20;t.fill(body)
  with p.expect_download() as dl:p.locator('#save').click()
  authored=out/'body-written.gyo';dl.value.save_as(authored);live=json.loads(subprocess.check_output(['node','--input-type=module','-e','import fs from "node:fs";import{openGyo}from"./public/gyo.mjs";let d=openGyo(fs.readFileSync(process.argv[1]));console.log(JSON.stringify(d.items.filter(e=>e.data.startsWith("webflow:")).map(e=>e.text).join("")))',str(authored)],cwd=root).decode('utf8'));assert live==body,(len(live),len(body))
  assert not errs,errs;print('actual copy with decomposed Jamo/combining/emoji, selection UTF16 exact, Escape/Undo/Redo, 150/200 zoom plan stable, save/reopen exact, live textarea writing JS0',selection,flush=True);b.close()
 with urllib.request.urlopen(urllib.request.Request(url+'/api/pdf?wrap=keep',data=raw,method='POST'),timeout=120) as f:(out/'edited.pdf').write_bytes(f.read())
 d=pymupdf.open(out/'edited.pdf');got=''.join(d[0].get_text().split());want=''.join(value.split());assert unicodedata.normalize('NFC',want) in unicodedata.normalize('NFC',got),(want,got)
 d[0].get_pixmap(dpi=300).save(out/'edited-300dpi.png')
 assert source.read_bytes()==originalSource
 print('actual PDF full edited source NFC text, 300dpi',len(d))
finally:srv.terminate();srv.wait()

"""Synthetic Windows-native parity regression for the Web sheet.

Run: python qa/native-structured-interactions.py
Optional QA_ROOT, QA_OUTPUT, QA_BROWSER (Chrome/Edge/Chromium executable).
Requires the normal portable runtime, playwright and pymupdf; no user files.
"""
import hashlib,json,os,socket,subprocess,sys,time,urllib.request
from pathlib import Path
import pymupdf as fitz
from playwright.sync_api import sync_playwright

ROOT=Path(os.environ.get('QA_ROOT',Path(__file__).resolve().parents[1])).resolve()
OUT=Path(os.environ.get('QA_OUTPUT',ROOT/'qa-output/structured-interactions')).resolve()
OUT.mkdir(parents=True,exist_ok=True)
with socket.socket()as sock:
 sock.bind(('127.0.0.1',0));port=str(sock.getsockname()[1])
URL='http://127.0.0.1:'+port
env=dict(os.environ,PORT=port,GYO_PORTABLE='1',GYO_PYTHON=sys.executable)
browser=os.environ.get('QA_BROWSER')or os.environ.get('GYO_CHROME')
if browser:env['GYO_CHROME']=browser
service=subprocess.Popen(['node','server.mjs'],cwd=ROOT,env=env,stdout=open(OUT/'server.log','w',encoding='utf8'),stderr=subprocess.STDOUT)
opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
report={};page_errors=[]
def diff_bytes(a,b):assert a.read_bytes()==b.read_bytes(),(a.name,b.name)
try:
 for _ in range(160):
  if service.poll()is not None:raise RuntimeError('Server exited; see server.log')
  try:opener.open(URL,timeout=1).close();break
  except OSError:time.sleep(.25)
 else:raise RuntimeError('Server did not start')
 with sync_playwright()as pw:
  kw={'headless':True,'args':['--disable-gpu']}
  if browser:chrome=pw.chromium.launch(executable_path=browser,**kw)
  else:
   try:chrome=pw.chromium.launch(channel='chrome',**kw)
   except Exception:chrome=pw.chromium.launch(**kw)
  ctx=chrome.new_context(viewport={'width':1680,'height':1000},accept_downloads=True,permissions=['clipboard-read','clipboard-write'])
  def start():
   page=ctx.new_page();page.on('pageerror',lambda e:page_errors.append(str(e)));page.on('dialog',lambda d:d.accept());page.set_default_timeout(30000)
   page.goto(URL,wait_until='domcontentloaded',timeout=90000);page.wait_for_function("!document.body.classList.contains('is-starting')")
   return page
  p=start()
  def load(file):
   p.locator('#file').set_input_files(str(file));p.wait_for_function("document.querySelector('#file').files.length===0")
  def save(name):
   with p.expect_download()as dl:p.locator('#save').click()
   file=OUT/(name+'.gyo');dl.value.save_as(str(file));return file
  def undo_redo(baseline,edited,name):
   p.locator('#workspace').focus();p.keyboard.press('Control+z');diff_bytes(save(name+'-undo'),baseline)
   p.keyboard.press('Control+y');diff_bytes(save(name+'-redo'),edited)
  def text(s):return p.locator('#paper .element.text').filter(has_text=s).first
  def edit():return p.locator('#paper textarea.native-table-direct-input')
  def close():
   cancel=p.locator('#cancel')
   (cancel if cancel.is_visible() else p.locator('#modal-close')).click();p.locator('#modal').wait_for(state='hidden')
  # Create the table through the real wizard, not a saved private document.
  p.locator('[data-add=table]').click()
  for name,value in [('셀 1,1','첫 번째 셀'),('셀 1,2','두 번째 셀'),('셀 2,1','아랫줄')]:p.get_by_role('textbox',name=name,exact=True).fill(value)
  p.locator('#confirm').click();p.locator('#modal').wait_for(state='hidden');base=save('table-base')
  first=text('첫 번째 셀');first_id=first.get_attribute('data-index')
  bbox=first.bounding_box();row_box=p.locator('#paper [data-index="1"]').bounding_box();whole=p.locator('#paper [data-index="0"]').bounding_box()
  x,y=whole['x']+3,row_box['y']+3;assert x<bbox['x']or y<bbox['y']
  p.mouse.click(x,y);assert p.get_by_role('button',name='현재 행 아래 추가',exact=True).count()
  p.mouse.dblclick(x,y);ta=edit();ta.wait_for();assert '1행 1열'in ta.get_attribute('aria-label')and not p.locator('#modal').is_visible()
  old_height=bbox['height'];old_y=text('아랫줄').bounding_box()['y']
  ta.fill('첫 번째 셀\n한글로 입력하는 둘째 줄\n내용을 추가하면 표의 높이가 늘어나야 합니다.')
  grow=p.locator('#paper [data-index="'+first_id+'"]').bounding_box()['height'];new_y=text('아랫줄').bounding_box()['y']
  assert grow>old_height and new_y>old_y
  p.screenshot(path=str(OUT/'table-inline-live.png'));ta.press('Control+Enter');ta.wait_for(state='detached');edited=save('table-edited');undo_redo(base,edited,'table')
  load(edited);diff_bytes(save('table-reopened'),edited)
  text('첫 번째 셀').click();p.keyboard.press('F2');ta.wait_for();ta.press('Tab');assert '1행 2열'in ta.get_attribute('aria-label')
  ta.press('Shift+Tab');assert '1행 1열'in ta.get_attribute('aria-label');ta.fill('취소할 입력');ta.press('Escape');diff_bytes(save('table-cancel'),edited)
  text('첫 번째 셀').dblclick();ta.wait_for();p.evaluate("navigator.clipboard.writeText('입력1\\t입력2\\n입력3\\t입력4')");ta.press('Control+v');ta.wait_for(state='detached')
  pasted=save('table-pasted');undo_redo(edited,pasted,'paste')
  text('입력1').click();p.get_by_role('button',name='셀 작업',exact=True).click();p.get_by_role('button',name='표 세부 편집',exact=True).click();assert '표 편집'in p.locator('#modal').inner_text();close()
  p.locator('#pdf').click()
  if p.get_by_role('button',name='바로 내보내기',exact=True).is_visible():p.get_by_role('button',name='바로 내보내기',exact=True).click()
  with p.expect_download(timeout=180000)as dl:p.get_by_text('일반 문서 검토용 PDF',exact=True).click()
  pdf=OUT/'table.pdf';dl.value.save_as(str(pdf))
  with fitz.open(pdf)as d:
   assert len(d)==1 and all(s in d[0].get_text()for s in ['입력1','입력2','입력3','입력4']);pix=d[0].get_pixmap(dpi=300);pix.save(OUT/'table-300.png')
   report['table']={'height_px':[old_height,grow],'row_y_px':[old_y,new_y],'pdf_pixels':[pix.width,pix.height],'rgb_sha':hashlib.sha256(pix.samples).hexdigest(),'padding_hit':True,'undo_redo':True,'reopened':True,'tab_shift_tab_escape':True,'tsv_paste':True,'wizard_retained':True}
  # Create linked/overflow fixtures from the synthetic table via the actual GYO parser.
  js=r"""import fs from 'node:fs';import {pathToFileURL}from 'node:url';import {join}from 'node:path';const [root,base,dir]=process.argv.slice(1);let m=await import(pathToFileURL(join(root,'public','gyo.mjs')).href),raw=fs.readFileSync(base),d=m.openGyo(raw),y=Math.max(...d.items.map(e=>e.y+e.h));d.tail=d.tail.replace(/(GYO_BLOCK \d+) -680/g,'$1 680');d.meta=m.tailInfo(d.tail);d.items.push(m.makeItem({x:19,y:y+4,w:172,h:7,pt:11.5,step:1.55,idx:-3,data:'',text:'뒤의 본문은 그대로 유지되어야 합니다.'}));fs.writeFileSync(join(dir,'linked.gyo'),m.serializeGyo(d));d=m.openGyo(raw);for(let e of d.items){e.y+=210;e.raw=undefined;e.original=undefined}fs.writeFileSync(join(dir,'overflow.gyo'),m.serializeGyo(d));"""
  subprocess.run(['node','--input-type=module','-e',js,str(ROOT),str(base),str(OUT)],check=True)
  linked=OUT/'linked.gyo';load(linked);following=text('뒤의 본문은 그대로');a=following.bounding_box()['y'];text('첫 번째 셀').dblclick();ta.wait_for();ta.fill('연결된 표 셀\n둘째 줄입니다.\n셋째 줄입니다.\n넷째 줄입니다.');b=following.bounding_box()['y'];ta.press('Control+Enter');c=following.bounding_box()['y'];assert b>a and abs(b-c)<.05;linked_edit=save('linked-edited');undo_redo(linked,linked_edit,'linked')
  load(base);text('첫 번째 셀').click();text('두 번째 셀').click(modifiers=['Shift']);p.get_by_role('button',name='셀 작업',exact=True).click();p.get_by_role('button',name='선택 셀 병합',exact=True).click();p.locator('#modal').wait_for(state='hidden');merged=save('merged');text('첫 번째 셀').dblclick();ta.press('Tab');assert '1행 3열'in ta.get_attribute('aria-label');ta.fill('병합 취소 검증');ta.press('Escape');diff_bytes(save('merged-cancel'),merged)
  overflow=OUT/'overflow.gyo';load(overflow);text('첫 번째 셀').dblclick();ta.fill('\n'.join(['내용 초과']*70));assert ta.input_value()=='첫 번째 셀';ta.press('Escape');diff_bytes(save('overflow-cancel'),overflow)
  report['linked_merged_overflow']={'linked_y_px':[a,b,c],'merged_tab_skip':True,'overflow_rejected':True}
  # Pending direct-cell recovery: close the isolated browser tab, not the
  # user's browser, then reopen and recover the saved draft.
  load(base);text('첫 번째 셀').dblclick();ta.fill('복구할 표 셀 입력');p.wait_for_function("document.querySelector('#recovery-status').textContent.includes('저장됨')",timeout=15000);p.wait_for_timeout(1000);p.close()
  p=start();p.locator('#modal').wait_for();assert '자동 복구'in p.locator('#modal').inner_text();p.get_by_role('button',name='복구',exact=True).first.click();p.locator('#modal').wait_for(state='hidden');ta=edit();ta.wait_for();assert ta.input_value()=='복구할 표 셀 입력';ta.press('Control+Enter');assert '복구할 표 셀 입력'.encode('utf-16le')in save('recovered').read_bytes();report['pending_recovery']=True
  # Canonical demonstration templates + a minimal synthetic formula.
  math=OUT/'formula.gyo';math.write_bytes(('GYO1 1 1\n0 9 19 25 172 35 12 1.55 0.55 0 1 1447446 -1 0 0 0 "math:latex:1" "\\\\frac{a}{b}"\nGYO_FOLIO 1\nGYO_BLOCK 0 930 0 0 -1\n').encode('utf-16le'))
  routes=[('chart',ROOT/'templates/651.gyo','#paper [data-index="0"]','차트'),('diagram',ROOT/'templates/449.gyo','#paper .element.text','V54'),('formula',math,'#paper [data-index="0"]','수식'),('genogram',ROOT/'templates/940.gyo','#paper img','가계도'),('spark',ROOT/'templates/083.gyo','#paper [data-index='+chr(34)+'0'+chr(34)+']','스파크라인'),('mindmap',ROOT/'templates/939.gyo','#paper [data-index='+chr(34)+'15'+chr(34)+']','마인드맵'),('dialogue',ROOT/'templates/340.gyo','#paper [data-index='+chr(34)+'1'+chr(34)+']','대화'),('callout',ROOT/'templates/835.gyo','#paper [data-index='+chr(34)+'3'+chr(34)+']','콜아웃'),('clinical',ROOT/'templates/507.gyo','#paper [data-index='+chr(34)+'5'+chr(34)+']','임상'),('measure',ROOT/'templates/082.gyo','#paper [data-index='+chr(34)+'1'+chr(34)+']','측정')]
  report['keys']=[]
  for name,file,selector,title in routes:
   load(file)
   for key in ('Enter','F2'):
    p.locator(selector).first.click();p.keyboard.press(key);p.locator('#modal[open]').wait_for();assert title in p.locator('#modal .dialog-head').inner_text();p.screenshot(path=str(OUT/('key-'+name+'-'+key+'.png')));close()
   diff_bytes(save('keys-'+name+'-cancel'),file);report['keys'].append({'type':name,'Enter':True,'F2':True,'cancel_exact':True})
  load(ROOT/'templates/651.gyo');p.locator('#paper [data-index="0"]').click();p.locator('#settings').focus();p.keyboard.press('Enter');assert '환경설정'in p.locator('#modal .dialog-head').inner_text();close()
  report['button_enter_preserved']=True
  assert not page_errors,page_errors;report['pageerrors']=page_errors;chrome.close()
finally:
 service.terminate()
 (OUT/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),'utf8')
print(json.dumps(report,ensure_ascii=False,indent=2))

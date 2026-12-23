from pathlib import Path
import os,subprocess,socket,time,urllib.request,json,hashlib
from playwright.sync_api import sync_playwright
p=Path(__file__).parent;r=Path(os.environ['GYO_ROOT']);qa=p/'fixtures';o=Path(os.environ.get('GYO_OUTPUT',str(p/'mobile-edit43-integrated')));o.mkdir(exist_ok=True)
rows=json.loads((p/'discovery/result.json').read_text(encoding='utf8'))['cases'];seen=set();cases=[]
for a in rows:
 if 'title'in a and a['title']not in seen:seen.add(a['title']);cases.append(a)
assert len(cases)==32
srcs={'geo':'geometry.gyo','shape':'metadata-shape-origin.gyo','image':'ppi-small-image.gyo','geno':'metadata-genogram-origin.gyo','formula':'r0427-formula27.gyo','counsel':'counsel-lesbian.gyo','chart':'chart-korea.gyo','table':'portable21-table-merged.gyo','exam':'exam38/Q41-edited.gyo','workbook':'workbook33/default-1.gyo','note':'r0425-same-note-foot.gyo'}
sample={28030,936,80,311,28041,968,825,1633}
configs=[('normal',1440,900,1,cases),('compact',1093,614,1.25,cases),('mobile',390,844,2,[x for x in cases if x['id']in sample]),('dpr150',1366,768,1.5,[x for x in cases if x['id']in sample]),('dpr175',1366,768,1.75,[x for x in cases if x['id']in sample]),('dpr200',1366,768,2,[x for x in cases if x['id']in sample])]
configs=[('compact',1093,614,1.25,[x for x in cases if x['id']==944]),('mobile',390,844,2,[x for x in cases if x['id'] in {28030,825}])]
with socket.socket()as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
url=f'http://127.0.0.1:{port}';srv=subprocess.Popen(['node','server.mjs'],cwd=r,env={**os.environ,'PORT':str(port),'GYO_PORTABLE':'1','GYO_JOB_MODE':'portable','GYO_PORTABLE_LOCAL_BROWSER':'1'},creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
res=[]
def ribbon_click(q,selector):
 el=q.locator(selector)
 if not el.is_visible():
  panel=el.evaluate("(e)=>e.closest('.ribbon-overflow-panel')?.id||null")
  if panel:q.locator('[aria-controls="'+panel+'"]').click(timeout=5000)
 el.click(timeout=5000)
def rectcheck(q):
 return q.evaluate("""()=>{let m=document.querySelector('#modal'),b=document.querySelector('#modal-body'),r=m.getBoundingClientRect(),f=[...m.querySelectorAll('.dialog-foot button,#modal-close')].filter(x=>!x.hidden&&x.getClientRects().length).map(x=>{let z=x.getBoundingClientRect();return {id:x.id,x:z.x,y:z.y,w:z.width,h:z.height,inside:z.left>=r.left-1&&z.right<=r.right+1&&z.top>=r.top-1&&z.bottom<=r.bottom+1&&z.left>=-1&&z.top>=-1&&z.right<=innerWidth+1&&z.bottom<=innerHeight+1}});return {x:r.x,y:r.y,w:r.width,h:r.height,viewport:[innerWidth,innerHeight],inside:r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,footer:f,horizontalOverflow:b.scrollWidth-b.clientWidth,verticalOverflow:b.scrollHeight-b.clientHeight,overflowX:getComputedStyle(b).overflowX,overflowY:getComputedStyle(b).overflowY,active:document.activeElement?.id??''}}""")
try:
 for _ in range(180):
  try:urllib.request.urlopen(url+'/api/features',timeout=.6);break
  except OSError:time.sleep(.2)
 else:raise RuntimeError('startup')
 with sync_playwright()as w:
  b=w.chromium.launch(headless=True,**({'executable_path':os.environ['GYO_BROWSER']} if os.environ.get('GYO_BROWSER') else {'channel':'chrome'}))
  for cfg,width,height,dpr,targets in configs:
   d=o/cfg;d.mkdir(exist_ok=True);ctx=b.new_context(viewport={'width':width,'height':height},device_scale_factor=dpr,accept_downloads=True);q=ctx.new_page();errs=[];q.on('pageerror',lambda e:errs.append(str(e)));q.on('dialog',lambda e:e.accept());q.goto(url);q.wait_for_function("!document.body.classList.contains('is-starting')")
   for case in targets:
    ident,kind,label=case['id'],case['source'],case['label'];rec={'config':cfg,'dpr':dpr,'id':ident,'title':case['title']}
    try:
     src=qa/srcs[kind];raw=src.read_bytes();q.locator('#file').set_input_files(str(src));q.wait_for_function("!document.body.classList.contains('document-swapping')");q.wait_for_timeout(200)
     if ident in {97,311,28041,28780,968,392,944,906,907}:
      el=q.locator('#paper .element[data-index]').first
      if el.count():el.click(timeout=5000)
     ribbon_click(q,'#commands');q.locator('.gcp-search input').wait_for(timeout=5000);q.locator('.gcp-search input').fill(label);row=q.locator(f'.gcp-row[data-command-id="{ident}"]').first;row.wait_for(timeout=5000)
     if row.get_attribute('aria-disabled')=='true':raise RuntimeError('actual command disabled: '+row.inner_text())
     prev=q.locator('.gcp-preview').bounding_box();row.hover();q.wait_for_timeout(250);after=q.locator('.gcp-preview').bounding_box();rec['previewLayoutStable']=prev==after
     if ident in sample and cfg in ('normal','compact','mobile'):q.screenshot(path=d/f'{ident}-palette.png')
     row.click();q.locator('#modal[open]').wait_for(timeout=10000);q.wait_for_timeout(200)
     title=q.locator('#modal-title').inner_text();assert title==case['title'],(title,case['title'])
     rec['before']=rectcheck(q);rec['overflowNodes']=q.evaluate('''()=>{let b=document.querySelector('#modal-body'),r=b.getBoundingClientRect(); return [...b.querySelectorAll('*')].filter(e=>e.getClientRects().length&&e.getBoundingClientRect().right>r.right+2).slice(0,50).map(e=>({tag:e.tagName,id:e.id,cls:String(e.className),width:e.getBoundingClientRect().width,right:e.getBoundingClientRect().right,scroll:e.scrollWidth,client:e.clientWidth,display:getComputedStyle(e).display,minw:getComputedStyle(e).minWidth,text:(e.textContent||'').slice(0,45)}))}''');q.screenshot(path=d/f'{ident}-modal.png')
     focus=[]
     for _ in range(6):
      q.keyboard.press('Tab');q.wait_for_timeout(60);focus.append(q.evaluate("""()=>{let m=document.querySelector('#modal'),e=document.activeElement,r=e?.getBoundingClientRect(),b=m.getBoundingClientRect();return {tag:e?.tagName,id:e?.id||'',contained:m===e||m.contains(e),inBounds:!r||r.left>=b.left-1&&r.right<=b.right+1&&r.top>=b.top-1&&r.bottom<=b.bottom+1}}"""))
     rec['tab']=focus;reverse=[]
     for _ in range(6):
      q.keyboard.press('Shift+Tab');reverse.append(q.evaluate("()=>{let m=document.querySelector('#modal'),e=document.activeElement;return {tag:e?.tagName,id:e?.id||'',contained:m===e||m.contains(e)}}"))
     rec['reverseTab']=reverse
     if ident in sample:
      h=q.locator('.dialog-head').bounding_box();x=h['x']+min(100,h['width']*.3);y=h['y']+min(20,h['height']/2);q.mouse.move(x,y);q.mouse.down();q.mouse.move(x+70,y+55,steps=6);q.mouse.up();q.wait_for_timeout(100);rec['dragged']=rectcheck(q);q.screenshot(path=d/f'{ident}-drag.png')
     if ident==28030:
      q.locator('.native-table-editor td textarea').first.fill('모바일 표 실제 편집')
      q.locator('.table-wrap').evaluate('(e)=>{e.scrollLeft=e.scrollWidth;return e.scrollLeft}')
      rec['localGridScroll']=q.locator('.table-wrap').evaluate('(e)=>({scroll:e.scrollLeft,range:e.scrollWidth-e.clientWidth})')
      q.locator('.native-table-editor td textarea').last.fill('마지막 셀')
      expected=['모바일 표 실제 편집','마지막 셀']
     elif ident==825:
      q.locator('.diagram-form textarea').first.fill('모바일 도해 실제 편집')
      expected=['모바일 도해 실제 편집']
     else:
      q.locator('.note-list button').nth(1).click();q.locator('.note-layout textarea[aria-label="주 내용"]').fill('각주 실제 입력 및 키보드 이동');q.get_by_role('button',name='변경 적용',exact=True).click()
      expected=['각주 실제 입력 및 키보드 이동']
     q.screenshot(path=d/f'{ident}-edited.png');q.locator('#confirm').click();q.locator('#modal[open]').wait_for(state='detached',timeout=15000)
     with q.expect_download(timeout=10000)as dl:ribbon_click(q,'#save')
     f=d/f'{ident}-source.gyo';dl.value.save_as(f);rec['sourceChanged']=f.read_bytes()!=raw
     q.locator('#file').set_input_files(str(f));q.wait_for_function("!document.body.classList.contains('document-swapping')");q.wait_for_timeout(200)
     with q.expect_download(timeout=10000)as dl:ribbon_click(q,'#save')
     again=d/f'{ident}-reopened.gyo';dl.value.save_as(again);rec['reopenExact']=again.read_bytes()==f.read_bytes()
     import pymupdf
     pdf=urllib.request.urlopen(urllib.request.Request(url+'/api/pdf?wrap=keep',data=f.read_bytes(),method='POST'),timeout=120).read();(d/f'{ident}.pdf').write_bytes(pdf);pdfdoc=pymupdf.open(stream=pdf,filetype='pdf');txt=''.join(' '.join(page.get_text().split())for page in pdfdoc);rec['pdfPages']=len(pdfdoc);rec['pdfText']=all(v in txt for v in expected)
     for i,page in enumerate(pdfdoc):page.get_pixmap(dpi=300).save(d/f'{ident}-pdf-{i+1}.png')
     assert rec['sourceChanged'] and rec['reopenExact'] and rec['pdfText'],rec
    except Exception as e:
     rec['error']=str(e).splitlines()[0]
     q.keyboard.press('Escape');q.wait_for_timeout(100)
     if q.locator('#modal').evaluate('(e)=>e.open') and q.locator('#modal-close').is_visible():q.locator('#modal-close').click()
    finally:
     res.append(rec);(o/'progress.json').write_text(json.dumps(res,ensure_ascii=False,indent=2),'utf8');print(cfg,ident,rec.get('error')or (str(rec['before']['inside'])+' footer '+str(all(x['inside']for x in rec['before']['footer']))+' focus '+str(all(x['contained']for x in rec['tab']))),flush=True)
   (d/'errors.json').write_text(json.dumps(errs,ensure_ascii=False),'utf8');ctx.close()
  b.close()
 (o/'final.json').write_text(json.dumps(res,ensure_ascii=False,indent=2),'utf8');print('total',len(res),'errors',sum('error'in x for x in res))
finally:srv.terminate();srv.wait()

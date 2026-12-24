import os,json,sys,subprocess,re,shutil,urllib.request,urllib.error,hashlib
from pathlib import Path
import sys,subprocess
from playwright.sync_api import sync_playwright
import pymupdf
root=Path.cwd();url=sys.argv[1];workspace=Path(sys.argv[2]).resolve();workspace.mkdir(parents=True,exist_ok=True);out=workspace/'cross';out.mkdir(exist_ok=True);subprocess.run(['node','qa/r573-keyboard-fixtures.mjs',str(workspace)],check=True);cases={};expected_text='문자검수 A B C D E F G H다음쪽 가나다 마바사 ABC'
def inspect(fn):
 r=subprocess.run(['node','qa/r573-keyboard-read.mjs',str(fn)],capture_output=True,check=True);return json.loads(r.stdout)
def model(p,name):
 with p.expect_download(timeout=60000)as dl:p.keyboard.press('Control+s')
 fn=out/(name+'.gyo');dl.value.save_as(fn);return fn,inspect(fn)
def story(m):return ''.join(o['text'] for o in m['items']if o['story'])
def fixed(m):return [o for o in m['items']if not o['story']]
def active(p):return p.evaluate("""()=>({tag:document.activeElement?.tagName,rich:document.activeElement?.dataset.richInline||'',a:document.activeElement?.selectionStart,b:document.activeElement?.selectionEnd,cross:document.activeElement?.dataset.flowCrossSelection||'',v:document.activeElement?.value})""")
def focus(p,idx=0):
 el=p.locator('#paper [data-index="'+str(idx)+'"]').first;el.wait_for();el.dblclick();p.wait_for_function("document.activeElement?.value!==undefined")
def clipboard(p):return p.evaluate('navigator.clipboard.readText()')
def snap(p,name):p.screenshot(path=str(out/(name+'.png')))
def wait(p,ms=350):p.wait_for_timeout(ms)
def open_file(p,fn):
 p.locator('#file').set_input_files(fn);p.wait_for_function("!document.body.classList.contains('is-starting')");wait(p)
def edition_pdf(fn,case,role=None):
 suffix='/api/pdf' if not role else '/api/exam-pdf?edition='+role
 with urllib.request.urlopen(urllib.request.Request(url+suffix,data=Path(fn).read_bytes(),method='POST'),timeout=240)as r:pdf=r.read();assert pdf[:5]==b'%PDF-'
 pf=out/(case+'.pdf');pf.write_bytes(pdf);d=pymupdf.open(pf);txt=''.join(''.join(p.get_text().split())for p in d)
 for i,pg in enumerate(d):pg.get_pixmap(dpi=300).save(str(out/(case+'-'+str(i+1)+'-300.png')))
 return txt,len(d)
with sync_playwright()as w:
 b=w.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking']);ctx=b.new_context(viewport={'width':1460,'height':1000},accept_downloads=True,permissions=['clipboard-read','clipboard-write']);p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto(url);p.wait_for_function("!document.body.classList.contains('is-starting')")
 for name in ['mixed','rich','pure']:
  file=(workspace/(name+'.gyo')).resolve();initial=inspect(file);assert story(initial)==expected_text
  open_file(p,file);focus(p,1 if name=='mixed'else 0);p.keyboard.press('Control+a');wait(p);assert active(p)['cross']=='0:35',(name,active(p));snap(p,name+'-all');p.keyboard.press('Control+c');assert clipboard(p)==expected_text,(name,clipboard(p))
  # Persisted story should keep neighboring objects during full-range cut.
  p.keyboard.press('Control+x');wait(p);assert clipboard(p)==expected_text;st=active(p);assert st['v']=='',(name,st)
  cut,cm=model(p,name+'-cut');assert story(cm)=='',(name,cm);assert fixed(cm)==fixed(initial),(name,fixed(cm),fixed(initial))
  # Reopen the original in its own transaction; replace selected ranges with
  # clipboard text plus combining Korean and an emoji, ensuring no scene lost.
  open_file(p,file);focus(p,1 if name=='mixed'else 0);p.keyboard.press('Control+a');p.evaluate("navigator.clipboard.writeText('새 본문 내용과 값, 검증 문장입니다.')");p.keyboard.press('Control+v');wait(p);st=active(p);assert st['v']=='새 본문 내용과 값, 검증 문장입니다.',(name,st);p.keyboard.press('Control+Enter');wait(p);assert active(p)['tag'] not in ['TEXTAREA'] and not active(p)['rich'],(name,active(p))
  target,after=model(p,name+'-paste');assert story(after)=='새 본문 내용과 값, 검증 문장입니다.';assert fixed(after)==fixed(initial),(name,fixed(after),fixed(initial))
  # Undo/redo explicit command works across full replacement.
  p.keyboard.press('Control+z');wait(p);u,um=model(p,name+'-undo');assert story(um)==expected_text,(name,um)
  p.keyboard.press('Control+y');wait(p);rr,rm=model(p,name+'-redo');assert story(rm)==story(after),(name,rm)
  open_file(p,target);re,rem=model(p,name+'-reopened');assert after==rem,(name,after,rem)
  txt,pages=edition_pdf(target,name+'-final');assert '새본문내용과값,검증문장입니다.' in txt,(name,txt)
  if name=='mixed':assert '별도제목보존'in txt
  cases[name]={'all_selected':35,'clipboard':expected_text,'cut_fixed_preserved':True,'paste_fixed_preserved':True,'undo_redo_reopen':True,'pdf_pages':pages,'source_sha256':hashlib.sha256(file.read_bytes()).hexdigest()}
  (out/'report.json').write_text(json.dumps(cases,ensure_ascii=False,indent=1),'utf8');print(name,'pass',flush=True)
 # Regression: exam remains an atomic question editor instead of selecting arbitrary
 # hidden teacher notes; save original bytes without altering protected answers.
 fn=(root/'qa/exam38/Q41-edited.gyo').resolve();open_file(p,fn);before=fn.read_bytes();n=p.locator('#paper [data-index="0"]').first;n.dblclick();p.wait_for_timeout(300);assert p.locator('dialog[open]').count()>0; snap(p,'exam-editor');p.keyboard.press('Escape');wait(p);s,_=model(p,'exam-original');assert s.read_bytes()==before
 for role in ['student','teacher','key']:
  t,pages=edition_pdf(s,'exam-'+role,role);assert ('SECRET'in t)==(role!='student'),(role,t);assert ('WHY'in t)==(role!='student'),(role,t)
 cases['exam']={'protected':True,'original_bytes_equal':True,'three_roles':True};assert not errors,errors;(out/'report.json').write_text(json.dumps(cases,ensure_ascii=False,indent=1),'utf8');b.close()

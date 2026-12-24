import json,hashlib,subprocess
from pathlib import Path
import sys,subprocess
from playwright.sync_api import sync_playwright
root=Path.cwd();url=sys.argv[1];workspace=Path(sys.argv[2]).resolve();workspace.mkdir(parents=True,exist_ok=True);out=workspace/'history';out.mkdir(exist_ok=True);subprocess.run(['node','qa/r573-keyboard-fixtures.mjs',str(workspace)],check=True);results={}
def state(p):return p.evaluate("""()=>{let a=document.activeElement;return {tag:a.tagName,rich:a.dataset.richInline||'',v:a.value,range:[a.selectionStart,a.selectionEnd],cross:a.dataset.flowCrossSelection}}""")
def save(p,name):
 with p.expect_download(timeout=30000)as dl:p.keyboard.press('Control+s')
 fn=out/(name+'.gyo');dl.value.save_as(fn);return json.loads(subprocess.run(['node','qa/r573-keyboard-read.mjs',str(fn)],capture_output=True,check=True).stdout)
def edit(p,idx):
 p.locator('#paper [data-index="'+str(idx)+'"]').first.dblclick();p.wait_for_function("document.activeElement?.value!==undefined")
def pause(p):p.wait_for_timeout(450)
def story(d):return ''.join(x['text']for x in d['items']if x['story'])
with sync_playwright()as w:
 b=w.chromium.launch(channel='chrome');ctx=b.new_context(viewport={'width':1450,'height':1000},accept_downloads=True,permissions=['clipboard-read','clipboard-write'])
 for case in ['initial-blank','initial-type','new-blank-cancel','new-type','mixed','rich','pure']:
  # Independent context so autosave/new dialog is never shared with another case.
  ctx=b.new_context(viewport={'width':1450,'height':1000},accept_downloads=True,permissions=['clipboard-read','clipboard-write']);p=ctx.new_page();err=[];p.on('dialog',lambda d:d.accept());p.on('pageerror',lambda e:err.append(str(e)));p.goto(url);p.wait_for_function("!document.body.classList.contains('is-starting')")
  if case.startswith(('initial','new')):
   if case.startswith('new'):
    p.locator('#new').click();pause(p)
   st=state(p);assert st['v']=='',(case,st);p.screenshot(path=str(out/(case+'-start.png')))
   if case.endswith('type'):
    p.keyboard.insert_text('첫 입력 한글 검증');pause(p);assert state(p)['v']=='첫 입력 한글 검증',(case,state(p));p.keyboard.press('Control+Enter');pause(p);m=save(p,case);assert len(m['items'])==1 and story(m)=='첫 입력 한글 검증',m
   else:
    if case.endswith('cancel'):p.keyboard.press('Escape');pause(p)
    m=save(p,case);assert not m['items'],(case,m)
   results[case]={'draft_focused':True,'saved_items':len(m['items']),'text':story(m)}
  else:
   f=workspace/(case+'.gyo');p.locator('#file').set_input_files(f);p.wait_for_function("document.querySelector('#name').value.includes('"+case+"')");idx=1 if case=='mixed' else 0;edit(p,idx);p.keyboard.press('End');p.keyboard.insert_text(' 추가');pause(p);st=state(p);assert ' 추가' in (st['v']or''),(case,st);p.screenshot(path=str(out/(case+'-typed.png')))
   p.keyboard.press('Control+z');pause(p);u=state(p);assert ' 추가'not in (u['v']or'')and u['v'] is not None,(case,u);p.screenshot(path=str(out/(case+'-undo-live.png')))
   p.keyboard.press('Control+y');pause(p);v=state(p);assert ' 추가'in(v['v']or''),(case,v);p.screenshot(path=str(out/(case+'-redo-live.png')));m=save(p,case+'-save');assert ' 추가'in story(m)
   results[case]={'typing_undo_redo_active':True,'caret_after_undo':u['range'],'caret_after_redo':v['range'],'source':story(m)}
  assert not err,(case,err);(out/'report.json').write_text(json.dumps(results,ensure_ascii=False,indent=1),'utf8');print(case,'pass',flush=True);ctx.close()
 b.close()

from playwright.sync_api import sync_playwright
import json,subprocess
from pathlib import Path
import sys,subprocess
r=Path.cwd();workspace=Path(sys.argv[2]).resolve();workspace.mkdir(parents=True,exist_ok=True);out=workspace/'ime';out.mkdir(exist_ok=True);url=sys.argv[1]
with sync_playwright()as w:
 b=w.chromium.launch(channel='chrome');p=b.new_page(viewport={'width':1450,'height':1000},accept_downloads=True);p.goto(url);p.wait_for_function("document.activeElement?.tagName==='TEXTAREA'")
 c=p.context.new_cdp_session(p)
 c.send('Input.imeSetComposition',{'text':'ㄱ','selectionStart':1,'selectionEnd':1});p.wait_for_timeout(75);p.screenshot(path=str(out/'composition-1.png'));a=p.evaluate('document.activeElement.value')
 c.send('Input.imeSetComposition',{'text':'값','selectionStart':1,'selectionEnd':1});p.wait_for_timeout(75);o=p.evaluate('document.activeElement.value');p.screenshot(path=str(out/'composition-2.png'))
 c.send('Input.insertText',{'text':'값'});p.wait_for_timeout(400);x=p.evaluate('document.activeElement.value');assert x=='값',(a,o,x)
 p.keyboard.press('Control+Enter')
 with p.expect_download()as dl:p.keyboard.press('Control+s')
 fn=out/'synthetic-ime.gyo';dl.value.save_as(fn);d=json.loads(subprocess.run(['node','qa/r573-keyboard-read.mjs',str(fn)],check=True,capture_output=True).stdout);assert len(d['items'])==1 and d['items'][0]['text']=='값',d
 (out/'report.json').write_text(json.dumps({'composition_first':a,'composition_second':o,'commit':x,'source':d['items'][0]['text'],'physical_IME':False},ensure_ascii=False),'utf8');print('Synthetic Chromium IME',a,o,x);b.close()

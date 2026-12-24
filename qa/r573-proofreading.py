"""Actual browser UI QA for explicit-only proofreading and PDF preflight choice.
Run against a started Windows/Linux portable server: python qa/r573-proofreading.py BASE_URL OUTPUT_DIR
Requires Playwright Chromium or GYO_CHROME and PyMuPDF. No source documents modified.
"""
from pathlib import Path
import os, sys, hashlib, json, time, requests
from playwright.sync_api import sync_playwright, expect
import pymupdf as fitz
root=Path(__file__).resolve().parents[1];base=sys.argv[1].rstrip('/');out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
sha=lambda b:hashlib.sha256(b).hexdigest()
src=out/'manual-proof-fixture.gyo'
src.write_bytes(('GYO1 1 2\n0 0 19 25 172 13 18 1.55 .55 1 0 1447446 -1 0 0 0 "heading:h1" "맞춤법 검사 확인"\n0 0 19 46 172 15 11.5 1.55 .55 0 0 1447446 -1 0 0 0 "" "내담자의 진술은 중요한 자료입니다. 괜찬슴니다. 안녕하새요."\nGYO_FOLIO 1\n').encode('utf-16le'))
exam=root/'qa/exam38/mixed-two-final.gyo';assert exam.is_file()
report={};errors=[];requests_seen=[]
def digest(q):
 with fitz.open(q) as d:
  return {'pages':len(d),'text':'\n'.join(p.get_text() for p in d),'pixels':[sha(p.get_pixmap(dpi=300,alpha=False).samples) for p in d]}
with sync_playwright() as pw:
 kw={'headless':True,'args':['--disable-background-networking']};chrome=os.environ.get('GYO_CHROME');
 if chrome:kw['executable_path']=chrome
 elif os.name=='nt':kw['channel']='chrome'
 b=pw.chromium.launch(**kw);p=b.new_page(viewport={'width':1480,'height':950},accept_downloads=True);p.set_default_timeout(90000)
 p.on('pageerror',lambda e:errors.append(str(e)));p.on('request',lambda r:requests_seen.append((r.method,r.url)));p.on('dialog',lambda d:d.accept())
 def counts():return [sum(m=='POST' and any(seg in u for seg in names) for m,u in requests_seen) for names in [('/api/spellcheck','/api/spacing'),('/api/pdf?','/api/exam-pdf','/api/workbook-pdf','/api/print-job')]]
 def open_source(path):p.locator('#file').set_input_files(path);p.wait_for_timeout(400)
 def prompt():
  p.locator('#pdf').click();expect(p.locator('#modal-title')).to_have_text('내보내기 전 맞춤법 검사');expect(p.locator('#confirm')).to_have_text('바로 내보내기');return p.locator('#modal').get_by_role('button',name='검사하기',exact=True)
 def proceed():p.locator('#confirm').click();expect(p.locator('#modal-title')).not_to_have_text('내보내기 전 맞춤법 검사')
 def download_click(locator,name):
  with p.expect_download(timeout=180000) as dl:locator.click()
  f=out/name;dl.value.save_as(str(f));return f
 try:
  p.goto(base,wait_until='domcontentloaded');p.locator('#startup').wait_for(state='hidden');open_source(src)
  # Rendering, selection and actual keyboard input generate zero proof requests.
  for _ in range(4):
   p.locator('#paper [data-index="1"]').dblclick(position={'x':60,'y':7});ta=p.locator('#paper textarea');expect(ta).to_be_focused();assert not ta.evaluate('(e)=>e.spellcheck');old=ta.input_value();ta.press('End');ta.press('Space');ta.press('Backspace');assert ta.input_value()==old;p.wait_for_timeout(550);assert p.locator('#paper .gy-edit-proof').count()==0;p.keyboard.press('Control+Enter')
  p.wait_for_timeout(950);assert counts()==[0,0],counts();report['typing_idle_requests']=counts();p.screenshot(path=str(out/'clean-active.png'))
  manual0=counts();p.locator('#spell-check').click();proof=p.locator('.gy-spell-dialog[open]');proof.wait_for();expect(proof.locator('.gy-spell-status')).to_contain_text('2개 단어');assert '괜찬슴니다' in proof.inner_text() and '안녕하새요' in proof.inner_text();expect(proof.get_by_role('button',name='내보내기 계속')).to_have_count(0);proof.locator('.gy-spell-close').click();report['manual_spell_requests']=counts()[0]-manual0[0];assert report['manual_spell_requests']>0
  base_counts=counts();assert prompt().is_enabled();p.screenshot(path=str(out/'pre-export-choice.png'));p.locator('#cancel').click();p.locator('#modal').wait_for(state='hidden');assert counts()==base_counts
  prompt();p.keyboard.press('Escape');p.locator('#modal').wait_for(state='hidden');assert counts()==base_counts
  # Review cancellation never saves a PDF or opens settings.
  prompt().click();proof.wait_for();expect(proof.locator('.gy-spell-status')).to_contain_text('2개 단어');proof.locator('.gy-spell-close').click();proof.wait_for(state='hidden');assert not p.locator('#modal').is_visible();assert counts()[1]==base_counts[1]
  # Review completion enters existing choices only once, with no automatic changes.
  prompt().click();proof.wait_for();expect(proof.locator('.gy-spell-status')).to_contain_text('2개 단어');p.screenshot(path=str(out/'pre-export-proof-dialog.png'));proof.get_by_role('button',name='내보내기 계속').click();expect(p.locator('#modal-title')).to_have_text('PDF 내보내기');f=download_click(p.get_by_role('button',name='일반 문서 검토용 PDF',exact=False),'reviewed.pdf');report['reviewed_pdf']=digest(f)
  a=counts();prompt();proceed();expect(p.locator('#modal-title')).to_have_text('PDF 내보내기');f=download_click(p.get_by_role('button',name='일반 문서 검토용 PDF',exact=False),'direct.pdf');report['direct_pdf']=digest(f);assert counts()[0]==a[0];assert report['direct_pdf']['pixels']==report['reviewed_pdf']['pixels']
  # Advanced print is reached through the same preflight (one prompt, no repeats).
  a=counts();prompt();proceed();p.get_by_role('button',name='인쇄용 고급 설정',exact=False).click();expect(p.locator('#modal-title')).to_have_text('인쇄용 PDF 설정');p.screenshot(path=str(out/'advanced-after-direct.png'));f=download_click(p.locator('#confirm'),'advanced.pdf');report['advanced_pdf']=digest(f);assert counts()[0]==a[0]
  f=download_click(p.locator('#save'),'roundtrip.gyo');assert f.read_bytes()==src.read_bytes();report['source_roundtrip']=sha(f.read_bytes())
  # No implicit examination of protected answers or private text.
  open_source(exam);a=counts();assert prompt().is_disabled();expect(p.locator('#modal-body')).to_contain_text('문항 편집 창');p.screenshot(path=str(out/'protected-choice.png'));proceed();expect(p.locator('#modal-title')).to_have_text('시험지 PDF 내보내기');f=download_click(p.get_by_role('button',name='학생용 문제',exact=False),'student.pdf');verify=digest(f);assert 'MIX-STEM' in verify['text'] and 'MIX-SECRET' not in verify['text'] and 'MIX-WHY' not in verify['text'];assert counts()[0]==a[0];report['student_pdf']=verify
  # No-runtime state injected only for UI capability testing, not a claimed environment failure.
  no=b.new_page(viewport={'width':1000,'height':760});no.on('pageerror',lambda e:errors.append(str(e)))
  def no_engine(route):
   res=route.fetch();data=res.json();data['spellcheck']=False;route.fulfill(response=res,json=data)
  no.route('**/api/features',no_engine);no.goto(base);no.locator('#startup').wait_for(state='hidden');no.locator('#file').set_input_files(src);no.locator('#paper [data-index="1"]').dblclick(position={'x':35,'y':6});assert not no.locator('#paper textarea').evaluate('(e)=>e.spellcheck');no.keyboard.press('Control+Enter');no.locator('#pdf').click();expect(no.locator('#modal-title')).to_have_text('내보내기 전 맞춤법 검사');expect(no.locator('#modal-body')).to_contain_text('검사 엔진을 사용할 수 없습니다');assert no.get_by_role('button',name='검사하기',exact=True).is_disabled();no.screenshot(path=str(out/'no-engine-choice.png'));no.locator('#confirm').click();expect(no.locator('#modal-title')).to_have_text('PDF 내보내기');no.close();report['no_engine_prompt']='capability-injection PASS'
  report['final_request_counts']=counts();assert not errors,errors;report['pageerrors']=errors;print('PASS',flush=True)
 finally:b.close();(out/'proof-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')

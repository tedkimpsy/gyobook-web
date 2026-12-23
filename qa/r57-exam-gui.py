import sys,os,pathlib,re,json,urllib.request,time,hashlib
from playwright.sync_api import sync_playwright
import pymupdf
root=pathlib.Path(__file__).resolve().parents[1]
base,out,src=sys.argv[1],pathlib.Path(sys.argv[2]).resolve(),pathlib.Path(sys.argv[3]).resolve();out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get("GYO_CHROME") or None,headless=True,args=['--disable-background-networking'])
 page=b.new_page(viewport={'width':2200,'height':1340},accept_downloads=True);errs=[];page.on('pageerror',lambda e:errs.append(str(e)));page.goto(base);page.locator('#startup').wait_for(state='hidden',timeout=45000)
 page.locator('#file').set_input_files(src);page.wait_for_timeout(550)
 def settings():
  page.locator('#exam-edit').click();page.get_by_role('button',name='시험지 제목 및 설명 편집').click()
 def note(v,text,commit=True):
  settings();page.get_by_label('현재 쪽 뒤에 추가').select_option(v);page.get_by_label('새 설명 쪽 내용').fill(text);page.screenshot(path=str(out/('adding-'+v+'.png')))
  page.locator('#confirm' if commit else '#cancel').click();page.locator('#modal').wait_for(state='hidden',timeout=90000)
 def download(name):
  with page.expect_download() as dl:page.locator('#save').click()
  path=out/name;dl.value.save_as(str(path));return path.read_bytes()
 note('2','SHOULD_NOT_BE_INSERTED',False);a=download('cancel.gyo');assert a==src.read_bytes(),'cancel'
 note('2','TEACHERNOTE');orig=download('teacher.gyo');page.locator('#undo').click();assert download('undo.gyo')==a;page.locator('#redo').click();assert download('redo.gyo')==orig;note('1','PUBLICNOTE')
 final=download('final.gyo');page.locator('#file').set_input_files(out/'final.gyo');page.wait_for_timeout(400);assert download('reopen.gyo')==final
 page.screenshot(path=str(out/'reopen.png'));b.close();assert not errs,errs
report={}
for edition in ['student','teacher','key','student-repeat','document']:
 mode=edition.split('-')[0]; req=urllib.request.Request(base+'/api/exam-pdf?edition='+mode+'&wrap=keep',data=final,method='POST')
 pdf=urllib.request.urlopen(req,timeout=180).read();(out/(edition+'.pdf')).write_bytes(pdf);d=pymupdf.open(stream=pdf,filetype='pdf');text=''.join(''.join(p.get_text().split()) for p in d);pixels=[]
 for i,p in enumerate(d):
  pix=p.get_pixmap(dpi=300,alpha=False);pixels.append(hashlib.sha256(pix.samples).hexdigest())
  if edition in ['student','teacher'] and i==1:pix.save(str(out/f'{edition}-page2-300dpi.png'))
 report[edition]={'pages':len(d),'teacher_note':'TEACHERNOTE'in text,'public_note':'PUBLICNOTE'in text,'secret':'SECRET-Q41'in text,'why':'WHY-Q42'in text,'pixels':pixels}
 print(edition,report[edition]['pages'],flush=True)
 if mode=='student':assert 'TEACHERNOTE' not in text and 'SECRET-' not in text and 'WHY-' not in text and 'PUBLICNOTE' in text
 elif mode=='teacher':assert all(s in text for s in ['TEACHERNOTE','PUBLICNOTE','SECRET-Q41','WHY-Q42'])
 elif mode=='key':assert all(s not in text for s in ['TEACHERNOTE','PUBLICNOTE']) and 'SECRET-Q41'in text
assert report['student']['pixels']==report['student-repeat']['pixels']
(out/'report.json').write_text(json.dumps(report,indent=2));print('PASS',flush=True)

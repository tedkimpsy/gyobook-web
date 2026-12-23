import io,sys,zipfile,json,pathlib,urllib.request,urllib.error,subprocess,os
import pymupdf,numpy as np
from playwright.sync_api import sync_playwright
url,out=sys.argv[1],pathlib.Path(sys.argv[2]);out.mkdir(exist_ok=True,parents=True);root=pathlib.Path(__file__).resolve().parents[1]
def post(file):
 try:
  with urllib.request.urlopen(urllib.request.Request(url+'/api/typst-source',data=file.read_bytes()),timeout=180) as r:return r.status,r.read()
 except urllib.error.HTTPError as e:return e.code,e.read()
report={}
for name in ['001','343','676']:
 code,b=post(root/'templates'/(name+'.gyo'));assert code==200,(name,code,b.decode('utf8','ignore')[:320]);z=zipfile.ZipFile(io.BytesIO(b));source=z.read('document.typ').decode()
 assert 'curve('in source and 'curve.move(' in source;d=pymupdf.open(stream=z.read('native-proof.pdf'),filetype='pdf');assert len(d)>=1 and any(p.get_drawings() for p in d)
 (out/(name+'.typ')).write_text(source,'utf8');(out/(name+'.pdf')).write_bytes(z.read('native-proof.pdf'));d[0].get_pixmap(dpi=300).save(str(out/(name+'-300dpi.png')))
 report[name]={'pages':len(d),'curves':source.count('curve('),'text_chars':sum(len(p.get_text()) for p in d),'edit_recompile':False}
 if name=='001':
  for n in z.namelist():
   dest=out/'extracted'/n;dest.parent.mkdir(exist_ok=True,parents=True);dest.write_bytes(z.read(n))
  edit=out/'extracted';f=edit/'document.typ';assert '천 리 길도' in source;f.write_text(source.replace('천 리 길도','천 리 길은'),'utf8')
  command=[os.environ.get('GYO_TYPST','typst'),'compile','--font-path','fonts','--ignore-system-fonts','document.typ','edited.pdf'];subprocess.run(command,cwd=edit,check=True,capture_output=True)
  edited=pymupdf.open(edit/'edited.pdf');assert '천리길은' in ''.join(edited[0].get_text().split());report[name]['edit_recompile']=True
assert post(root/'qa/exam38/Q41-edited.gyo')[0]==400
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get('GYO_CHROME') or None);p=b.new_page(viewport={'width':2200,'height':1340},accept_downloads=True);p.goto(url);p.wait_for_function("!document.body.classList.contains('is-starting')");p.locator('#file').set_input_files(root/'templates/001.gyo');p.locator('.paper .element').first.wait_for();p.locator('#commands').click();p.locator('.gcp-search input').fill('Typst');p.locator('.gcp-row[data-command-id="6"]').click()
 with p.expect_download(timeout=120000) as dl:p.locator('#confirm').click()
 dl.value.save_as(out/'vector-source-ui.zip');assert zipfile.ZipFile(out/'vector-source-ui.zip').read('document.typ')==(out/'001.typ').read_bytes().replace(b'\r\n',b'\n');b.close()
(out/'source-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),'utf8');print(report,flush=True)

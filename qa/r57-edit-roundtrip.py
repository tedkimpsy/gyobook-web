"""Edit a real generated paragraph in each newly supported source family, then
recompile and read the result without any source GYO or browser present."""
from pathlib import Path
import re,sys,json,subprocess,os,tempfile,shutil
import pymupdf
root=Path(__file__).resolve().parents[1];folder=Path(sys.argv[1]).resolve();out=folder/'edit-results';out.mkdir(exist_ok=True);res={}
for n in ['001','343','676','256','572']:
 src=folder/f'{n}.typ';assets=folder/'asset-templates'/n;src=assets/'document.typ' if assets.exists() else src
 source=src.read_text('utf8');hit=None
 for line in source.splitlines():
  if 'context {let t=box(text(' not in line:continue
  for m in re.finditer(r'"(?:\\.|[^"\\])*"',line):
   t=json.loads(m[0])
   if re.search('[가-힣]',t):hit=(m[0],t);break
  if hit:break
 assert hit,(n,'no actual editable Korean text')
 tmp=out/n;tmp.mkdir(exist_ok=True);typ=tmp/'document.typ';typ.write_bytes(source.replace(hit[0],json.dumps('QA수정',ensure_ascii=False),1).encode())
 if assets.exists() and (assets/'images').exists():shutil.copytree(assets/'images',tmp/'images',dirs_exist_ok=True)
 r=subprocess.run([os.environ.get('GYO_TYPST','typst'),'compile','--font-path',str(root/'fonts'),'--ignore-system-fonts','--root',str(tmp),str(typ),str(tmp/'output.pdf')],capture_output=True);assert r.returncode==0,r.stderr[:800]
 d=pymupdf.open(tmp/'output.pdf');assert 'QA수정' in ''.join(''.join(p.get_text().split())for p in d)
 res[n]=dict(originalText=hit[1],editedText='QA수정',pages=len(d),images=sum(len(p.get_images())for p in d),vectorPaths=sum(len(p.get_drawings())for p in d))
(out/'results.json').write_text(json.dumps(res,ensure_ascii=False,indent=2),'utf8');print(res)

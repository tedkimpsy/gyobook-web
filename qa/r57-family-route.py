"""Through production HTTP, download, locally edit and compile real Typst source.
All files are public templates except an optional synthetic Korean table.
"""
from pathlib import Path
import json,re,sys,os,subprocess,zipfile,io,urllib.request,urllib.error
import pymupdf
root=Path(__file__).resolve().parents[1];url=sys.argv[1];out=Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True);outindex=out/'family-routes.json';log=json.loads(outindex.read_text('utf8')) if outindex.exists() else {}
def post(raw):
 try:
  with urllib.request.urlopen(urllib.request.Request(url+'/api/typst-source',data=raw,method='POST'),timeout=300) as r:return r.status,r.read()
 except urllib.error.HTTPError as e:return e.code,e.read()
def check(n,f):
 status,data=post(f.read_bytes());assert status==200,(status,data.decode('utf8',errors='replace')[:380]);folder=out/n;folder.mkdir(exist_ok=True);z=zipfile.ZipFile(io.BytesIO(data));assert z.testzip()is None
 for entry in z.namelist():
  p=(folder/entry).resolve();assert folder in p.parents or p==folder
  if entry.endswith('/'):continue
  p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(z.read(entry))
 raw=z.read('document.typ').decode();textdoc=pymupdf.open(folder/'native-proof.pdf');count=len(textdoc);oldpdf=''.join(''.join(p.get_text().split())for p in textdoc)
 if n in ['941','table-edited']:assert textdoc[0].get_images()==[]
 if n=='table-edited':assert all(t in oldpdf for t in ['교사','학생','교실','메모'])
 lines=raw.splitlines(True)
 orig=None
 for i,line in enumerate(lines):
  if (not line.startswith('#place')or 'text('not in line or (n=='941' and 'let z='not in line)) :continue
  for m in re.finditer(r'"(?:\\.|[^"\\])*"',line):
   t=json.loads(m.group())
   if not re.search('[가-힣]',t)or '<svg'in t:continue
   orig=t;lines[i]=line[:m.start()]+json.dumps('점검수정',ensure_ascii=False)+line[m.end():];break
  if orig:break
 shape_edit=False
 if not orig and n=='925':
  for i,line in enumerate(lines):
   if ',curve(fill:rgb(' not in line:continue
   oldx=float(re.search(r'dx:([\d.-]+)mm',line)[1]);lines[i]=re.sub(r'dx:[\d.-]+mm',f'dx:{oldx+2}mm',line,count=1).replace('fill:rgb("e8f4ef")','fill:rgb("008057")');orig='native curve + fill';shape_edit=True;break
 assert orig,(n,'no visible text or native path selected')
 edited=folder/'edited.typ';edited.write_bytes(''.join(lines).encode());dest=folder/'edited.pdf'
 r=subprocess.run([os.getenv('GYO_TYPST','typst'),'compile','--font-path',str(root/'fonts'),'--ignore-system-fonts','--root',str(folder),str(edited),str(dest)],capture_output=True,timeout=120);assert r.returncode==0,r.stderr[:700]
 new=pymupdf.open(dest);newtext=''.join(''.join(p.get_text().split())for p in new);assert len(new)==count
 if shape_edit:
  origpath=textdoc[0].get_drawings()[0];matches=[d for d in new[0].get_drawings()if d['fill'] is not None and max(abs(c-v)for c,v in zip(d['fill'],[0,128/255,87/255]))<.01];assert len(matches)==1 and abs((matches[0]['rect'].x0-origpath['rect'].x0)*25.4/72-2)<.0001
 else:assert '점검수정'in newtext
 first=new[0].get_pixmap(dpi=300,alpha=False);first.save(str(folder/'edited-300.png'))
 return {'status':'pass','http':200,'pages':count,'vector_marks':sum(len(p.get_drawings())for p in textdoc),'raster_images':sum(len(p.get_images())for p in textdoc),'original':orig,'visible_edit':'+2mm · #008057' if shape_edit else '점검수정','pixel300':[first.width,first.height],'files':z.namelist()}
for n in sys.argv[3:]:
 if log.get(n,{}).get('status')=='pass':continue
 try:log[n]=check(n,out/'table-edited.gyo' if n=='table-edited' else root/'templates'/(n+'.gyo'))
 except Exception as ex:log[n]={'status':'failed','message':repr(ex)}
 outindex.write_text(json.dumps(log,ensure_ascii=False,indent=1),'utf8');print(n,log[n]['status'],flush=True)

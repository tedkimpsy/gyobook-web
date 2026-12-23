"""Pass through the production HTTP worker -> editable .typ -> Typst-built PDF.
Retain per-file PDF, .typ and 300-dpi PNG; restart without losing completed cases."""
import pathlib,sys,json,urllib.request,urllib.error,zipfile,io,hashlib,time,unicodedata,math,subprocess
import pymupdf,numpy as np
root=pathlib.Path(__file__).resolve().parents[1];url,folder=sys.argv[1],pathlib.Path(sys.argv[2]).resolve();folder.mkdir(exist_ok=True,parents=True)
manifest=json.loads((folder/'manifest.json').read_text(encoding='utf8'));trace=folder/'results.json';res=json.loads(trace.read_text('utf8')) if trace.exists() else {}
def save():
 t=trace.with_suffix('.new');t.write_text(json.dumps(res,ensure_ascii=False,indent=1),'utf8');t.replace(trace)
def norm(s):return ''.join(unicodedata.normalize('NFKC',s).split()).replace('\u200b','').replace('\u00ad','')
def marks(draw):
 if not draw['items']:return []
 op,*v=draw['items'][0]
 if op=='re':return [v[0].tl,v[0].bl,v[0].tr,v[0].br]
 if op=='qu':return [v[0].ul,v[0].ll,v[0].ur,v[0].lr]
 return [p for p in v if isinstance(p,pymupdf.Point)]
for idx,(name,pages) in enumerate(manifest.items()):
 if (res.get(name) or {}).get('status')=='pass':continue
 n=name[:-4]
 if '--existing' in sys.argv and not(folder/(n+'.pdf')).exists():continue
 raw=(root/'templates'/name).read_bytes();prior=res.get(name) or {};attempts=[];start=time.monotonic()
 try:
  if not (folder/(n+'.pdf')).exists() or not(folder/(n+'.typ')).exists():
   for trial in range(3):
    try:
     req=urllib.request.Request(url+'/api/typst-source',data=raw,method='POST')
     with urllib.request.urlopen(req,timeout=260)as z:buf=z.read()
     with zipfile.ZipFile(io.BytesIO(buf))as z:
      assert z.testzip() is None;src=z.read('document.typ');pdf=z.read('native-proof.pdf')
     assert src and pdf.startswith(b'%PDF');(folder/(n+'.typ')).write_bytes(src);(folder/(n+'.pdf')).write_bytes(pdf);break
    except urllib.error.HTTPError as e:
     msg=e.read().decode('utf8','replace')[:350];attempts.append(msg)
     if trial>=2 or not any(k in msg for k in ['임시 파일','생성에 실패했습니다','구성 요소']):raise ValueError(msg)
     time.sleep(2+trial*3)
  source=(folder/(n+'.typ')).read_text('utf8');d=pymupdf.open(folder/(n+'.pdf'));assert len(d)==len(pages);checks=[];errors=[]
  for pi,(p,g) in enumerate(zip(d,pages)):
   im=p.get_pixmap(dpi=300,alpha=False);arr=np.frombuffer(im.samples,np.uint8).reshape(im.height,im.width,3);ink=int((arr.min(2)<245).sum());assert ink>10;im.save(str(folder/(f'{n}-{pi+1}-300.png')))
   expected=g['size'];paper=[abs(p.rect.width*25.4/72-expected['w']),abs(p.rect.height*25.4/72-expected['h'])];assert max(paper)<.001
   text=norm(p.get_text());missing=[v for v in g['text'] if norm(v) and norm(v) not in text]
   draws=p.get_drawings();vectors=[(x,marks(x))for x in draws];gaps=[]
   for e in g['path']:
    mx=(e['x']+e['w']*e['first'][0]/1000)*72/25.4;my=(e['y']+e['h']*e['first'][1]/1000)*72/25.4
    val=min((math.hypot(t.x-mx,t.y-my)*25.4/72 for v,ps in vectors for t in ps),default=999);gaps.append(val)
   if missing:errors.append(f'p{pi+1} text missing {len(missing)}: {str(missing)[:160]}')
   if max(gaps,default=0)>.005:errors.append(f'p{pi+1} path start mismatch {max(gaps):.5f} mm')
   checks.append(dict(size=[g['size']['w'],g['size']['h']],text_objects=len(g['text']),missing_text=len(missing),source_paths=len(g['path']),pdf_drawings=len(draws),max_first_point_delta_mm=round(max(gaps,default=0),7),ink_pixels=ink,px300_sha256=hashlib.sha256(im.samples).hexdigest()))
  res[name]=dict(status='inspect' if errors else 'pass',checks=checks,errors=errors,seconds=round(time.monotonic()-start,2),attempt_errors=attempts)
 except Exception as e:res[name]=dict(status='failed',message=repr(e),attempt_errors=attempts)
 save();print(idx+1,name,res[name]['status'],flush=True)

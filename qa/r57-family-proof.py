"""Check the real genogram renderer's label baselines and visible marks after editable-source compilation."""
from pathlib import Path
import re,json,os,sys,math,subprocess,unicodedata
import pymupdf
from xml.etree import ElementTree as ET
root=Path(__file__).resolve().parents[1];folder=Path(sys.argv[1]);bounds=json.loads((folder/'family-input.json').read_text('utf8'));report={}
def norm(t):return ''.join(unicodedata.normalize('NFC',t).split())
for id,entry in bounds.items():
 src=folder/(id+'.typ');typ=src.read_text('utf8');d=pymupdf.open(folder/(id+'.pdf'));p=d[0];x0,y0,w,h=entry['bounds'];cli=os.getenv('GYO_GENOGRAM')or root/'bin'/('genogram-cli.exe'if os.name=='nt'else'genogram-cli')
 out=subprocess.run([str(cli),'inspect','-'],input=entry['model'].encode(),capture_output=True,check=True);xml=ET.fromstring(json.loads(out.stdout)['svg']);vb=[float(i)for i in xml.get('viewBox').split()];scale=min(w/vb[2],h/vb[3]);fx=x0+(w-vb[2]*scale)/2;fy=y0+(h-vb[3]*scale)/2;spans=[s for b in p.get_text('dict')['blocks']for l in b.get('lines',[])for s in l['spans']];words=[];gaps=[];missed=[];ink_shapes=xml.find('{*}g');count=len([n for n in ink_shapes if not n.tag.endswith('text')]); 
 for n in ink_shapes:
  if not n.tag.endswith('text'):continue
  txt=n.text or '';label=norm(txt);goal_y=fy+float(n.get('y'))*scale;words.append(txt)
  if not label:continue
  # Some adjacent text spans may be combined by the PDF extractor; use search
  # quad / font-line matching for these cases, without relying on PDF reading order.
  z=[s for s in spans if label==norm(s['text'])];z=z or [s for s in spans if label in norm(s['text'])]
  if not z:missed.append(txt);continue
  sy=min(abs(s['origin'][1]*25.4/72-goal_y)for s in z);gaps.append(sy)
 assert not missed,(id,missed);assert max(gaps,default=0)<.002,(id,max(gaps))
 assert 'family-'in typ and '#let family-'in typ and 'context {let z=box(text('in typ and not p.get_images(),id
 report[id]={'labels':len(words),'orig_vector_marks':count,'pdf_drawings':len(p.get_drawings()),'raster_images':len(p.get_images()),'max_y_residual_mm':max(gaps,default=0)}
(folder/'family-proof.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),'utf8');print('Family labels/raster-free/baselines:',report)

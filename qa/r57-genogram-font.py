"""Default keeps bundled fonts; explicit host-font permission honors the native
genogram font stack without shipping OS font binaries (Windows font QA)."""
from pathlib import Path
import io,sys,json,urllib.request,zipfile
import pymupdf
root=Path(__file__).resolve().parents[1];url=sys.argv[1];out=Path(sys.argv[2]).resolve();out.mkdir(exist_ok=True,parents=True);results={};raw=(root/'templates/941.gyo').read_bytes()
for name,query in [('bundled',''),('host','?systemFonts=1')]:
 with urllib.request.urlopen(urllib.request.Request(url+'/api/typst-source'+query,data=raw,method='POST'),timeout=180)as r:z=zipfile.ZipFile(io.BytesIO(r.read()))
 pdf=z.read('native-proof.pdf');src=z.read('document.typ').decode();p=pymupdf.open(stream=pdf,filetype='pdf')[0];spans=[v for b in p.get_text('dict')['blocks']for line in b.get('lines',[])for v in line['spans']];w=[(v['font'],v['origin'][1])for v in spans if v['text']=='친할아버지'];assert len(w)==1 and not p.get_images()
 assert not any(('/malgun' in n.lower() or '/noto' in n.lower())for n in z.namelist())
 assert ('font:("Malgun Gothic","Noto Sans KR","Pretendard")'in src)==(name=='host')
 if name=='bundled':assert 'Pretendard'in w[0][0]
 else:assert any(key in w[0][0].lower()for key in ['malgun','notosans','pretendard'])
 results[name]={'font':w[0][0],'baseline_pt':w[0][1],'images':len(p.get_images())}
 (out/(name+'.pdf')).write_bytes(pdf);(out/(name+'.typ')).write_bytes(src.encode());p.get_pixmap(dpi=300).save(str(out/(name+'-300.png')))
assert abs(results['host']['baseline_pt']-results['bundled']['baseline_pt'])<.0001
(out/'font-results.json').write_text(json.dumps(results,indent=2),'utf8');print(results)

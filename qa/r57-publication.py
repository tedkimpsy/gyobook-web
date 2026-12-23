import base64,hashlib,json,os,pathlib,secrets,sys,urllib.request
import pymupdf
url,out=sys.argv[1],pathlib.Path(sys.argv[2]);root=pathlib.Path(__file__).resolve().parents[1];out.mkdir(exist_ok=True,parents=True)
pwd=secrets.token_urlsafe(18);results={}
for role,copy,pr,dist in [('ordinary',False,False,False),('student',True,False,False),('teacher',False,True,False),('key',True,True,True)]:
 f=root/('qa/geometry.gyo' if role=='ordinary' else 'qa/exam38/Q41-edited.gyo');raw=f.read_bytes();o=dict(mode='live',dpi=300,pages='',bleed=False,crop_marks=False,watermark='교재공방 QA',opacity=15,restrict_copy=copy,restrict_print=pr,distribution=dist,password=pwd)
 data={'gyo':base64.b64encode(raw).decode(),'edition':role,'wrap':'keep','options':o}
 req=urllib.request.Request(url+'/api/print-job',data=json.dumps(data).encode(),headers={'Content-Type':'application/json'})
 try: pdf=urllib.request.urlopen(req,timeout=240).read()
 except urllib.error.HTTPError as e:raise AssertionError((e.code,e.read().decode())) from e
 d=pymupdf.open(stream=pdf,filetype='pdf');assert d.needs_pass and not d.authenticate('wrong') and d.authenticate(pwd)
 flags=d.permissions;assert bool(flags&pymupdf.PDF_PERM_COPY)==(not copy) and bool(flags&pymupdf.PDF_PERM_PRINT)==(not pr)
 pix=[];parts=[]
 for p in d:
  parts.append(''.join(p.get_text().split()));im=p.get_pixmap(dpi=300);pix.append(hashlib.sha256(im.samples).hexdigest())
 assert all('교재공방QA' in t for t in parts),(role,parts[0][:500]);txt=''.join(parts)
 if role=='student':assert 'SECRET-'not in txt and 'WHY-'not in txt
 if role in ['teacher','key']:assert 'SECRET-'in txt and 'WHY-'in txt
 assert raw==f.read_bytes();results[role]={'pages':len(d),'copyPermitted':not copy,'printPermitted':not pr,'markOnEveryPage':True,'pixels300dpi':pix};(out/'security-combinations.json').write_text(json.dumps(results,indent=2),'utf8')
 print(role,'PASS',flush=True)

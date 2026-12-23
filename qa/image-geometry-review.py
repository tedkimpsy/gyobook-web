from pathlib import Path
import os,subprocess,time,urllib.request,json,base64,socket,pymupdf as f
from playwright.sync_api import sync_playwright
r=Path(__file__).resolve().parents[1];q=r/'qa';out=r/'qa-output'/'image-geometry';out.mkdir(parents=True,exist_ok=True);mm=72/25.4;expected=json.loads((q/'ppi-expected.json').read_text());result=[]
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
url=f'http://127.0.0.1:{port}';env=dict(os.environ,PORT=str(port),GYO_PORTABLE='1',GYO_JOB_MODE='portable',GYO_PORTABLE_LOCAL_BROWSER='1');p=subprocess.Popen([os.environ.get('GYO_NODE','node'),'server.mjs'],cwd=r,env=env,**({'creationflags':subprocess.CREATE_NO_WINDOW} if os.name=='nt' else {}))
def request(route,data,content=None):
 headers={'Content-Type':content} if content else {};req=urllib.request.Request(url+route,data=data,headers=headers,method='POST')
 with urllib.request.urlopen(req,timeout=180) as resp:return resp.read()
def analyze(file,ex,bleed=False):
 d=f.open(file);rows=[]
 for pg in d:
  for i in pg.get_image_info(xrefs=True):
   t=next((v for v in ex if v['pw']==i['width'] and v['ph']==i['height'] and v['pg']==pg.number),None)
   if t is None:continue
   box=f.Rect(i['bbox']);trim=pg.trimbox;ox=trim.x0 if bleed else 0;oy=trim.y0 if bleed else 0;actual=[(box.x0-ox)/mm,(box.y0-oy)/mm,box.width/mm,box.height/mm];want=[t['x'],t['y'],t['w'],t['h']];err=max(abs(a-b) for a,b in zip(actual,want));assert err<.001,(file,t,err);smask=next((x[1] for x in pg.get_images(full=True) if x[0]==i['xref']),0);assert t['name']!='alpha.png' or smask>0;rows.append({'name':t['name'],'max_error_mm':err,'ppi':[i['width']*25.4/actual[2],i['height']*25.4/actual[3]],'alpha':bool(smask)})
  pg.get_pixmap(dpi=300,alpha=False).save(file.with_name(file.stem+f'-p{pg.number+1}-300dpi.png'))
 assert len(rows)==len(ex),(file,rows);return {'file':file.name,'pages':len(d),'images':rows}
try:
 for _ in range(100):
  try:urllib.request.urlopen(url+'/api/features',timeout=.7);break
  except OSError:time.sleep(.3)
 else:raise RuntimeError('server startup')
 mixed=(q/'ppi-mixed-image.gyo').read_bytes();small=(q/'ppi-small-image.gyo').read_bytes();
 for n,raw,ex in [('ordinary',mixed,expected),('small',small,[{'name':'180x120','pw':180,'ph':120,'pg':0,'x':51.38,'y':46.586666666666666,'w':15.24,'h':10.16}])]:
  file=out/(n+'.pdf');file.write_bytes(request('/api/pdf',raw));result.append(analyze(file,ex))
 j={'gyo':base64.b64encode(mixed).decode(),'edition':'ordinary','wrap':'auto','options':{'mode':'live','dpi':300,'bleed':True,'crop_marks':True},'preflight':False};file=out/'bleed.pdf';file.write_bytes(request('/api/print-job',json.dumps(j).encode(),'application/json'));result.append(analyze(file,expected,True))
 html=request('/api/preview-html',mixed).decode('utf8');assert html.count('raster-print')==3
 with sync_playwright() as pw:
  opts={'headless':True};opts.update({'executable_path':os.environ['GYO_CHROME']} if os.environ.get('GYO_CHROME') else {'channel':'chrome'} if os.name=='nt' else {'args':['--no-sandbox']});b=pw.chromium.launch(**opts);pg=b.new_page();pg.set_content(html);pg.evaluate('document.fonts.ready');file=out/'preview.pdf';pg.pdf(path=file,prefer_css_page_size=True,print_background=True);b.close();result.append(analyze(file,expected))
 (out/'results.json').write_text(json.dumps(result,indent=2));print(json.dumps(result,indent=2))
finally:p.terminate();p.wait(timeout=15)
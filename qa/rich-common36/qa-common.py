from pathlib import Path
import os,subprocess,time,json,urllib.request,pymupdf as fitz,numpy as np,sys,hashlib
from playwright.sync_api import sync_playwright
p=Path(__file__).parent;root=Path(os.environ.get('GYO_QA_ROOT',sys.argv[1] if len(sys.argv)>1 else str(p.parents[1])));f=p/'rich-typography6.gyo';tag='proof';out=p/tag;out.mkdir(exist_ok=True);port=int(os.environ.get('GYO_QA_PORT','19665'));url=f'http://127.0.0.1:{port}'
raw=f.read_bytes();s=subprocess.Popen(['node','server.mjs'],cwd=root,env={**os.environ,'PORT':str(port),'GYO_PORTABLE':'1','GYO_JOB_MODE':'portable','GYO_PRINT_BROWSER':'playwright'},creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0),stdout=open(out/'server.log','w'),stderr=subprocess.STDOUT)
try:
 for i in range(100):
  try:urllib.request.urlopen(url+'/api/features',timeout=1);break
  except:time.sleep(.3)
 with sync_playwright() as pw:
  b=pw.chromium.launch(**({'executable_path':os.environ['GYO_QA_CHROMIUM']} if os.environ.get('GYO_QA_CHROMIUM') else {'channel':'chrome'}),headless=True,args=['--disable-gpu','--no-proxy-server']);q=b.new_page(viewport={'width':1600,'height':1000},device_scale_factor=1);q.goto(url);q.wait_for_function("!document.body.classList.contains('is-starting')");q.locator('#file').set_input_files(str(f));q.wait_for_selector('#paper .element[data-rich]');q.set_default_timeout(30000)
  pages=[];checks=[]
  for zoom in [100,200]:
   q.locator('#zoom').select_option(str(zoom))
   for pg in range(6):
    q.locator('.pagebtn').nth(pg).click();q.locator(f'#paper .element[data-index="{pg*3}"]').wait_for();q.wait_for_function("document.querySelectorAll('#paper svg[data-rich-visual-for]').length===3")
    a=q.locator('#paper').evaluate("""paper=>Array.from(paper.querySelectorAll('svg[data-rich-visual-for]'),svg=>{let n=paper.querySelector('.element[data-index="'+svg.dataset.richVisualFor+'"]'),ink=n.querySelector('.baseline-ink');return {index:+svg.dataset.richVisualFor,svg:svg.outerHTML,child:svg.innerHTML,source:ink.textContent,sourceExact:svg.textContent===ink.textContent,opacity:getComputedStyle(ink).opacity,plan:JSON.parse(n.dataset.canonicalRichPlan),transform:svg.style.transform,anchors:[...svg.querySelectorAll('text.native-rich-svg-run')].filter(t=>t.getNumberOfChars()>0).map(t=>{let v=t.getStartPositionOfChar(0),a=v.matrixTransform(t.getScreenCTM()),r=paper.getBoundingClientRect();return {text:t.textContent,xPt:(a.x-r.left)*210/r.width*72/25.4,yPt:(a.y-r.top)*297/r.height*72/25.4,localX:v.x,localY:v.y}})}})""")
    assert len(a)==3 and all(x['sourceExact'] for x in a),(pg,zoom,a)
    if zoom==100:pages.append(a);q.screenshot(path=out/f'screen-p{pg+1}.png')
    else:checks.extend(dict(index=x['index'],sameSvg=x['child']==y['child'],sameSource=x['source']==y['source'],samePlan=x['plan']==y['plan']) for x,y in zip(a,pages[pg]))
    print('capture',pg+1,zoom,len(a),flush=True)
  (out/'screen-vectors.json').write_text(json.dumps(pages,ensure_ascii=False),'utf8')
  preview=q.request.post(url+'/api/preview-html?wrap=auto',data=raw,timeout=120000);assert preview.ok,preview.text();html=preview.text().replace('size:210mm 297mm','size:210.5mm 297.5mm').replace('width:210mm;height:297mm','width:210.5mm;height:297.5mm')
  (out/'preview.html').write_text(html,encoding='utf8');q2=b.new_page();q2.set_content(html);q2.wait_for_function("document.fonts.status==='loaded' && document.querySelectorAll('.sheet').length===6 && document.querySelectorAll('.sheet svg.native-rich-svg').length===18")
  compare=q2.evaluate("""pages=>{let results=[];for(let [pg,arr]of pages.entries()){let sheet=document.querySelector('.sheet.p'+pg),objs=[...sheet.querySelectorAll(':scope > .object[data-rich="1"]')];if(objs.length!==arr.length)throw Error('missing rich objects pg'+pg);for(let j=0;j<arr.length;j++){let x=arr[j],n=objs[j],v=n.querySelector('svg.native-rich-svg');if(!v)throw Error('missing vector '+x.index);let tmp=document.createElement('template');tmp.innerHTML=x.svg;let s=tmp.content.firstElementChild;
   let rawExact=s.innerHTML===v.innerHTML; let er=n.getBoundingClientRect(),pr=sheet.getBoundingClientRect();s.style.transform='translate('+(-(er.left-pr.left))+'px,'+(-(er.top-pr.top))+'px) scale('+(96/72)+')';s.removeAttribute('data-rich-visual-for');let plan=JSON.parse(n.dataset.canonicalRichPlan),sourceExact=s.textContent===v.textContent;results.push({index:x.index,rawExact,sourceExact,samePlan:JSON.stringify(plan)===JSON.stringify(x.plan),planMax:Math.max(...plan.map((r,i)=>Math.max(Math.abs(r[2]-x.plan[i][2]),Math.abs(r[3]-x.plan[i][3])))),svgRuns:s.querySelectorAll('text.native-rich-svg-run').length,differences:[...s.children].flatMap((e,i)=>{let t=v.children[i];if(!t)return [{i,missing:true}];let attrs=[...new Set([...e.getAttributeNames(),...t.getAttributeNames()])].map(k=>[k,e.getAttribute(k),t.getAttribute(k)]).filter(v=>v[1]!==v[2]);return attrs.length?[{i,text:e.textContent,attrs}]:[]})});v.replaceWith(s)}}return results}""",pages)
  q2.pdf(path=str(out/'screen-plan-raw.pdf'),prefer_css_page_size=True,print_background=True,display_header_footer=False);q2.close()
  subprocess.run([sys.executable,str(root/'bleed-source.py'),str(out/'screen-plan-raw.pdf'),str(out/'screen-plan.pdf')],input=json.dumps({'dims':[{'w':210,'h':297}]*6,'margin':0,'tailA4':False}),text=True,check=True)
  r=q.request.post(url+'/api/pdf?wrap=auto',data=raw,timeout=120000);assert r.ok,r.text();(out/'direct.pdf').write_bytes(r.body());b.close()
 a=fitz.open(out/'screen-plan.pdf');b=fitz.open(out/'direct.pdf');assert len(a)==len(b)==6
 R=[]
 for i,(x,y)in enumerate(zip(a,b)):
  ap=x.get_pixmap(dpi=300,alpha=False);bp=y.get_pixmap(dpi=300,alpha=False);na=np.frombuffer(ap.samples,np.uint8).reshape(-1,3);nb=np.frombuffer(bp.samples,np.uint8).reshape(-1,3);R.append({'page':i+1,'pixels':len(na),'diff':int(np.any(na!=nb,axis=1).sum()),'mean_abs':float(np.abs(na.astype(int)-nb.astype(int)).mean()),'textExact':x.get_text()==y.get_text()});ap.save(out/f'screen-plan-{i+1}-300.png');bp.save(out/f'direct-{i+1}-300.png')
 result={'sourceSha256':hashlib.sha256(raw).hexdigest(),'sourceUnchanged':raw==f.read_bytes(),'zoom':checks,'svg':compare,'pages':R};(out/'report.json').write_text(json.dumps(result,indent=2),'utf8');print(json.dumps(dict(pages=R,svgExact=sum(x['rawExact'] for x in compare),zoomExact=sum(x['sameSvg'] for x in checks),sourceUnchanged=result['sourceUnchanged'])),flush=True)
 assert raw==f.read_bytes() and all(x['rawExact'] and x['sourceExact'] and x['samePlan'] for x in compare) and all(x['diff']==0 and x['textExact'] for x in R) and all(x['sameSvg'] and x['sameSource'] and x['samePlan'] for x in checks),result
finally:s.terminate();s.wait()

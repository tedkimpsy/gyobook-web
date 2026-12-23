from pathlib import Path
import os,subprocess,socket,urllib.request,time,json,pymupdf
from playwright.sync_api import sync_playwright
r=Path(__file__).parent;root=Path(os.environ['GYO_ROOT']).resolve();source=r/'anchor24-fit.gyo';raw=source.read_bytes();out=r/'qa24-svg-final';out.mkdir(exist_ok=True)
expected=json.loads(subprocess.check_output(['node','--input-type=module','-e','import fs from "node:fs";import {openGyo} from "./public/gyo.mjs";let d=openGyo(fs.readFileSync(process.argv[1]));console.log(JSON.stringify(Array.from({length:d.pages},(_,p)=>d.items.filter(e=>e.page===p).map(e=>e.text).join(""))))',str(source)],cwd=root).decode('utf8'))
probe="""()=>{let paper=document.querySelector('.paper'),pr=paper.getBoundingClientRect(),first=document.querySelector(".native-plain-svg-line"),mat=first.getScreenCTM(),fx=1/mat.a,fy=1/mat.d,rows=[],glyphs=[],counts=[];for(let el of [...paper.querySelectorAll('.element')]){let lines=[...el.querySelectorAll('.native-plain-svg-line')];if(!lines.length)continue;counts.push({idx:el.dataset.index??'folio',rows:lines.length,canonical:el.dataset.nativePlainRows,plan:JSON.parse(el.dataset.canonicalPlan)});for(let l of lines){let text=l.textContent,m=l.getScreenCTM(),n=l.getNumberOfChars(),parts=[...text];if(n!==parts.length)throw Error('SVG character count '+n+'/'+parts.length);let first=true;for(let i=0;i<n;i++){let t=parts[i];if(!t.trim())continue;let q=l.getStartPositionOfChar(i).matrixTransform(m),record={idx:el.dataset.index??'folio',text:t,x:(q.x-pr.left)*fx,y:(q.y-pr.top)*fy};glyphs.push(record);if(first){rows.push(record);first=false}}}}return {lines:rows,glyphs,counts}}"""
def pdfchars(pg):return [c for b in pg.get_text('rawdict')['blocks'] if 'lines'in b for l in b['lines'] for s in l['spans'] for c in s['chars'] if not c['c'].isspace()]
def norm(t):return ''.join(t.split())
metrics={}
for tag in ['keep','auto','adaptive']:
 with socket.socket() as sock:sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
 url=f'http://127.0.0.1:{port}';srv=subprocess.Popen(['node','server.mjs'],cwd=root,env=dict(os.environ,PORT=str(port),GYO_PORTABLE='1',GYO_JOB_MODE='portable',GYO_PORTABLE_LOCAL_BROWSER='1'),creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 try:
  for _ in range(150):
   try:urllib.request.urlopen(url+'/api/features',timeout=.6);break
   except OSError:time.sleep(.2)
  else:raise RuntimeError('startup')
  with urllib.request.urlopen(urllib.request.Request(url+'/api/pdf?wrap='+tag,data=raw,method='POST'),timeout=150) as x:(out/(tag+'.pdf')).write_bytes(x.read())
  d=pymupdf.open(out/(tag+'.pdf'));assert len(d)==24;pdfs=[pdfchars(pg) for pg in d];missing=[]
  for i,pg in enumerate(d):
   a=norm(''.join(c['c'] for c in pdfs[i]));want=norm(expected[i])+str(i+1).zfill(2)
   if a!=want:missing.append((i+1,len(a),len(want)))
   pg.get_pixmap(dpi=300).save(out/(tag+f'-{i+1:02d}-300dpi.png'))
  print(tag,'actual PDF24 pages, text mismatches',missing,flush=True)
  assert not missing,missing
  allrows={}
  with urllib.request.urlopen(urllib.request.Request(url+'/api/preview-html?wrap='+tag,data=raw,method='POST'),timeout=150) as x:preview=x.read().decode('utf8')
  with sync_playwright() as w:
   b=w.chromium.launch(headless=True,**({'executable_path':os.environ['GYO_TEST_CHROMIUM']} if os.getenv('GYO_TEST_CHROMIUM') else {'channel':'chrome'}));p=b.new_page(viewport={'width':1440,'height':1000},device_scale_factor=1.5);p.goto(url);p.wait_for_function("!document.body.classList.contains('is-starting')");p.locator('#file').set_input_files(str(source));p.locator('.paper .element').first.wait_for();p.set_viewport_size({'width':2600,'height':1000});p.locator('#settings').click();p.get_by_label('한글 줄바꿈',exact=True).select_option(tag);p.locator('#confirm').click();p.set_viewport_size({'width':1440,'height':1000});p.wait_for_timeout(150)
   q=b.new_page();q.set_content(preview);q.wait_for_function("document.fonts.status==='loaded' && document.querySelectorAll('[data-canonical-plan]').length>=96",timeout=30000);previewPlans=q.evaluate("()=>[...document.querySelectorAll('.sheet')].map(s=>[...s.querySelectorAll('[data-canonical-plan]')].map(n=>JSON.parse(n.dataset.canonicalPlan)))");assert len(previewPlans)==24 and all(len(x)==4 for x in previewPlans);q.close()
   for zoom in [75,100,125,150,200]:
    p.locator('#zoom').select_option(str(zoom));data=[];mismatches=[];linecounts=[];planMismatch=[];glyphDetails={};maxline=[0.0,0.0];maxglyph=[0.0,0.0];canonical=0;compared=0;skipped=0
    for i in range(24):
     p.locator('#pages .pagebtn').nth(i).click();p.locator(f'.paper .element[data-index="{i*3}"]').first.wait_for();rows=p.evaluate(probe);target=pdfs[i];screenPlan=p.locator('.paper [data-canonical-plan]').evaluate_all("ns=>ns.map(n=>JSON.parse(n.dataset.canonicalPlan))")
     if screenPlan!=previewPlans[i]:planMismatch.append(i+1)
     linecounts.append([x['rows'] for x in rows['counts']]);canonical+=sum(bool(x['canonical']) for x in rows['counts'])
     for row in rows['lines']:
      cand=[c for c in target if c['c']==row['text']]
      if cand:
       c=min(cand,key=lambda x:abs(x['origin'][0]-row['x'])+abs(x['origin'][1]-row['y']));dx=abs(c['origin'][0]-row['x']);dy=abs(c['origin'][1]-row['y']);maxline[0]=max(maxline[0],dx);maxline[1]=max(maxline[1],dy);data.append({'page':i+1,'idx':row['idx'],'text':row['text'],'dx':dx,'dy':dy})
     text=norm(''.join(x['text'] for x in rows['glyphs']));pdftext=norm(''.join(x['c'] for x in target));want=norm(expected[i])+str(i+1).zfill(2)
     if text!=want or text!=pdftext:mismatches.append([i+1,len(text),len(want),len(pdftext)])
     else:
      offset=0;sm={};pm={}
      for c in rows['glyphs']:sm[offset]=c;offset+=len(c['text'])
      offset=0
      for c in target:pm[offset]=c;offset+=len(c['c'])
      for k,c in sm.items():
       if k not in pm or c['text']!=pm[k]['c']:skipped+=1;continue
       pchar=pm[k];compared+=1;dx=abs(c['x']-pchar['origin'][0]);dy=abs(c['y']-pchar['origin'][1]);glyphDetails['x']={'page':i+1,'screen':c,'pdf':pchar,'delta':dx} if dx>maxglyph[0] else glyphDetails.get('x');glyphDetails['y']={'page':i+1,'screen':c,'pdf':pchar,'delta':dy} if dy>maxglyph[1] else glyphDetails.get('y');maxglyph[0]=max(maxglyph[0],dx);maxglyph[1]=max(maxglyph[1],dy)
     if zoom==100 and i in [0,11,23]:p.screenshot(path=str(out/(tag+f'-screen-p{i+1}.png')))
    allrows[zoom]={'lineMaxPt':maxline,'glyphMaxPt':maxglyph,'glyphCompared':compared,'clusterSkipped':skipped,'lineAnchors':len(data),'canonicalBlocks':canonical,'screenTextMismatches':mismatches,'lineCounts':linecounts,'planMismatchPages':planMismatch,'glyphDetails':glyphDetails,'rows':data}
    print(tag,zoom,'line',maxline,'glyph',maxglyph,'anchors',len(data),'glyphs',compared,'skipped',skipped,'canonical',canonical,'mismatch',mismatches,'planMismatch',planMismatch,flush=True)
   b.close()
  metrics[tag]={'pdfTextMismatches':missing,'zooms':allrows}
 finally:srv.terminate();srv.wait()
(out/'results.json').write_text(json.dumps(metrics,ensure_ascii=False,indent=2),'utf8')
assert source.read_bytes()==raw

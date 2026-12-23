"""Independent fast gate: same production browser source generator/fonts + actual
Typst binary; keeps the HTTP single-document ZIP smoke separate from this pass."""
import base64,pathlib,subprocess,os,json,sys,hashlib
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1];url,out,manifest=sys.argv[1],pathlib.Path(sys.argv[2]).resolve(),pathlib.Path(sys.argv[3]);out.mkdir(exist_ok=True,parents=True);m=json.loads(manifest.read_text('utf8'));log=out/'batch.json';results=json.loads(log.read_text('utf8')) if log.exists() else {}
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get('GYO_CHROME') or None,args=['--disable-background-networking'])
 p=b.new_page();p.goto(url+'/index.html');p.wait_for_function("!document.body.classList.contains('is-starting')")
 p.evaluate("""async()=>{document.body.innerHTML=''; await Promise.all([['Regular',400],['Medium',500],['SemiBold',600],['Bold',700]].map(async([n,w])=>{let f=new FontFace('Pretendard','url(/fonts/Pretendard-'+n+'.otf)',{weight:String(w)});document.fonts.add(await f.load())}));let {openGyo}=await import('/gyo.mjs'), {editableTypstSource}=await import('/typst-plain-source.mjs'), {rawRows}=await import('/raw-rows.mjs');let {genogramSource}=await import('/genogram-ui.mjs');window.engineInputs=bytes=>{const d=openGyo(Uint8Array.from(atob(bytes),c=>c.charCodeAt(0)));return d.items.flatMap((e,i)=>e.kind===10?[{i,kind:10,w:e.w,h:e.h,data:e.text}]:e.kind===5&&genogramSource(d,i)?[{i,kind:5,data:genogramSource(d,i)}]:[])};window.renderGyo=([bytes,charts,families])=>{let d=openGyo(Uint8Array.from(atob(bytes),c=>c.charCodeAt(0))),r=editableTypstSource(d,rawRows,charts,families);return [r.source,Array.from(r.assets,([k,v])=>{let a=[];for(let i=0;i<v.length;i+=16000)a.push(String.fromCharCode(...v.slice(i,i+16000)));return[k,btoa(a.join(''))]})]}}""")
 for name,g in m.items():
  if results.get(name,{}).get('status')=='pass':continue
  try:
   raw=base64.b64encode((root/'templates'/name).read_bytes()).decode();charts={};families={}
   for entry in p.evaluate("b=>window.engineInputs(b)",raw):
    ischart=entry['kind']==10
    exe=os.getenv('GYO_CHART_ENGINE'if ischart else'GYO_GENOGRAM') or root/'bin'/(('chart_cli'if ischart else'genogram-cli')+('.exe'if os.name=='nt'else''))
    cmd=['native-primitives',str(entry['w']),str(entry['h'])]if ischart else['inspect','-']
    sub=subprocess.run([str(exe),*cmd],input=entry['data'].encode(),capture_output=True,timeout=45);assert sub.returncode==0,(name,sub.stderr[:180]);v=json.loads(sub.stdout)
    if ischart:charts[str(entry['i'])]=v
    else:families[str(entry['i'])]=v['svg']
   source,assets=p.evaluate("v=>window.renderGyo(v)",[raw,charts,families])
   typ=out/(name[:-4]+'.typ');pdf=typ.with_suffix('.pdf');typ.write_bytes(source.encode());compile_path=typ
   if assets:
    pack=out/'asset-templates'/name[:-4];pack.mkdir(exist_ok=True,parents=True);compile_path=pack/'document.typ';compile_path.write_bytes(source.encode())
    for key,val in assets:
     dest=(pack/key).resolve();assert pack in dest.parents;dest.parent.mkdir(exist_ok=True,parents=True);dest.write_bytes(base64.b64decode(val,validate=True))
   r=subprocess.run([os.environ.get('GYO_TYPST','typst'),'compile','--font-path',str(root/'fonts'),'--ignore-system-fonts','--root',str(out),str(compile_path),str(pdf)],capture_output=True,timeout=75);assert r.returncode==0,r.stderr.decode('utf8','replace')[:400];results[name]={'status':'pass','sourceSha256':hashlib.sha256(source.encode()).hexdigest()}
  except Exception as e:results[name]={'status':'failed','message':repr(e)}
  t=log.with_suffix('.new');t.write_text(json.dumps(results),'utf8');t.replace(log);print(name,results[name]['status'],flush=True)
 b.close()

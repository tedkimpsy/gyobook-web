"""Patch links into an already rendered ordinary PDF. Does not change page content."""
import sys,json,pathlib,os,hashlib,tempfile,math
import pymupdf as fitz
MM=72/25.4
def need(v,m):
 if not v:raise ValueError(m)
def clip_y(p,y,span):return fitz.Rect(0,max(0,(y-3)*MM),p.rect.width,min(p.rect.height,(y+span+7)*MM))
def target(d,page,label,y):
 need(0<=page<len(d),"Destination page missing")
 p=d[page];matches=p.search_for(label,clip=clip_y(p,y,12))
 need(matches,"Target caption/heading text absent in rendered page")
 box=min(matches,key=lambda z:abs(z.y0-y*MM));return fitz.Point(0,max(0,box.y0-10))
def compatible(p,rect,dst):
 for l in p.get_links():
  if l.get("kind")==fitz.LINK_GOTO and l.get("page")==dst and l["from"].intersects(rect):return True
 return False
def add_links(input,output,manifest):
 inp=pathlib.Path(input);out=pathlib.Path(output)
 need(inp.is_file() and out.resolve()!=inp.resolve() and not out.exists(),"Output must be a fresh path")
 orig=hashlib.sha256(inp.read_bytes()).hexdigest()
 need(isinstance(manifest,dict) and 1<=manifest["pages"]<=2000,"Invalid manifest")
 planned=[]
 with fitz.open(inp) as d:
  need(not d.is_encrypted and not d.metadata.get("encryption"),"Encrypted PDF unsupported")
  need(len(d)>=manifest["pages"],"Rendered page count shorter than document")
  for r in manifest["references"]:
   p=d[r["page"]];dest=target(d,r["targetPage"],r["targetLabel"],r["targetY"]);rects=p.search_for(r["token"],clip=clip_y(p,r["sourceY"],r["sourceH"]))
   need(rects,"Reference text absent: "+r["token"])
   for box in rects:planned.append((r["page"],box,r["targetPage"],dest,"cross-reference"))
  for r in manifest["toc"]:
   p=d[r["page"]];dest=target(d,r["targetPage"],r["targetLabel"],r["targetY"]);box=fitz.Rect([z*MM for z in r["rect"]]);need(p.rect.contains(box),"TOC link outside page")
   need(p.search_for(r["targetLabel"],clip=box),"Rendered TOC label absent")
   # preserve native precise text and page-number links, don't overlay if present
   planned.append((r["page"],box,r["targetPage"],dest,"toc"))
  external=[]
  for r in manifest.get("external",[]):
   p=d[r["page"]];url=r["url"]
   need(url.startswith(("https://","http://")) and not any(c.isspace() or ord(c)<32 for c in url),"Unsafe URL")
   rects=p.search_for(r["token"],clip=clip_y(p,r["sourceY"],r["sourceH"]))
   need(rects,"External URL text absent")
   for rect in rects:external.append((r["page"],rect,url))
  added=0
  for pg,rect,dst,point,kind in planned:
   p=d[pg]
   if compatible(p,rect,dst):continue
   p.insert_link({"kind":fitz.LINK_GOTO,"from":rect,"page":dst,"to":point,"zoom":0})
   added+=1
  for pg,rect,url in external:
   p=d[pg]
   if any(l.get("kind")==fitz.LINK_URI and l.get("uri")==url and l["from"].intersects(rect) for l in p.get_links()):continue
   p.insert_link({"kind":fitz.LINK_URI,"from":rect,"uri":url});added+=1
  data=d.tobytes(garbage=0,deflate=False)
 with fitz.open("pdf",data) as v:
  for pg,rect,dst,point,kind in planned:need(compatible(v[pg],rect,dst),"Link destination verification failed")
  for pg,rect,dst,point,kind in planned:
   matching=[l for l in v[pg].get_links() if l.get("kind")==fitz.LINK_GOTO and l.get("page")==dst and l["from"].intersects(rect)]
   need(any(abs(l["to"].y-point.y)<=5 for l in matching),"Link target vertical position differs")
  for pg,rect,url in external:
   need(any(l.get("kind")==fitz.LINK_URI and l.get("uri")==url and l["from"].intersects(rect) for l in v[pg].get_links()),"External link verification failed")
  links=[{"sourcePage":pg,"targetPage":dst,"targetY":point.y,"kind":kind} for pg,rect,dst,point,kind in planned]
 need(hashlib.sha256(inp.read_bytes()).hexdigest()==orig,"Input changed")
 staged=None
 try:
  fd,staged=tempfile.mkstemp(prefix=".gyobook-links-",suffix=".tmp",dir=out.parent)
  with os.fdopen(fd,"wb") as f:f.write(data);f.flush();os.fsync(f.fileno())
  if os.name=="nt":os.rename(staged,out);staged=None
  else:os.link(staged,out)
 finally:
  if staged is not None:os.unlink(staged)
 return {"linksAdded":added,"linksVerified":links,"externalVerified":len(external),"sourceSHA256":orig}
if __name__=="__main__":
 try:
  r=add_links(sys.argv[1],sys.argv[2],json.loads(pathlib.Path(sys.argv[3]).read_text(encoding="utf-8-sig")));print(json.dumps({"ok":True,"result":r}))
 except Exception as e:print(json.dumps({"ok":False,"error":str(e)},ensure_ascii=True));sys.exit(1)

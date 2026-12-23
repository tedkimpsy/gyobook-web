"""Local, atomic print pipeline. PDF permission flags are not DRM enforcement.
Input must already contain the correct student/teacher projection."""
import argparse, pathlib, os, sys, json, math, re, tempfile, secrets, hashlib, io, struct
import pymupdf as fitz
from PIL import Image, ImageCms
import numpy as np
MM=72/25.4
class Reject(Exception): pass
def require(test,msg):
 if not test: raise Reject(msg)
def number(x,lo,hi): return isinstance(x,(float,int)) and not isinstance(x,bool) and math.isfinite(x) and lo<=x<=hi
def page_range(raw,n):
 if raw is None or raw=="":return list(range(n))
 require(isinstance(raw,str) and len(raw)<=10000,"Invalid page range")
 out=[]
 for token in raw.split(","):
  m=re.fullmatch(r"\s*(\d+)(?:\s*-\s*(\d+))?\s*",token);require(m,"Invalid page range")
  a=int(m.group(1)); b=int(m.group(2) or a);require(1<=a<=b<=n,"Page range outside document")
  out.extend(range(a-1,b))
 require(len(set(out))==len(out) and out,"Duplicate/empty page range")
 return out
def icc_profile(path):
 p=pathlib.Path(path);require(p.is_file() and not p.is_symlink() and p.suffix.lower() in (".icc",".icm"),"Select a local ICC/ICM printer profile")
 require(p.stat().st_size<=16*1024*1024,"ICC too large");b=p.read_bytes()
 require(len(b)>=132 and int.from_bytes(b[:4],"big")==len(b) and b[12:20]==b"prtrCMYK" and b[20:24] in (b"XYZ ",b"Lab ") and b[36:40]==b"acsp","Not a valid CMYK output-device ICC")
 n=int.from_bytes(b[128:132],"big");end=132+n*12;require(1<=n<=4096 and end<=len(b),"Invalid ICC tag table")
 for i in range(n):
  pos=132+i*12;off=int.from_bytes(b[pos+4:pos+8],"big");length=int.from_bytes(b[pos+8:pos+12],"big");require(off>=end and length>=8 and off+length<=len(b),"Invalid ICC tag range")
 try: prof=ImageCms.ImageCmsProfile(io.BytesIO(b));transform=ImageCms.buildTransformFromOpenProfiles(ImageCms.createProfile("sRGB"),prof,"RGB","CMYK",renderingIntent=ImageCms.Intent.RELATIVE_COLORIMETRIC);ImageCms.applyTransform(Image.new("RGB",(1,1),"white"),transform)
 except Exception as e:raise Reject("ICC color conversion failed") from e
 return b,transform
def preflight(d):
 pages=[];fonts={}
 for i,p in enumerate(d):
  images=[]
  for im in p.get_image_info(xrefs=True):
   bbox=fitz.Rect(im["bbox"]);w,h=bbox.width,bbox.height
   dpi=[im["width"]*72/w if w>0 else 0,im["height"]*72/h if h>0 else 0]
   images.append({"xref":im.get("xref"),"dpi":[round(z,1) for z in dpi],"under300":min(dpi)<299.0})
  for f in p.get_fonts(full=True):
   xr=f[0]
   if xr not in fonts:
    try: embedded=bool(d.extract_font(xr)[3])
    except Exception: embedded=False
    fontfile=embedded;kind="embedded-font-file" if embedded else "unembedded-font-file"
    if f[2]=="Type3":
     # Type3 glyph programs are page-contained PDF streams, not an extractable font file.
     # Report this separately; never infer absent source font from extract_font alone.
     try:
      typ,raw=d.xref_get_key(xr,"CharProcs")
      if typ=="xref":raw=d.xref_object(int(raw.split()[0]))
      refs=[int(m) for m in re.findall(r"/[^\s/<>]+\s+(\d+)\s+0\s+R",raw)]
      if refs and all(d.xref_is_stream(n) and bool(d.xref_stream(n)) for n in refs):
       kind="type3-glyph-programs-present"
      else:kind="type3-glyph-programs-missing"
     except Exception:kind="type3-glyph-programs-unverified"
    fonts[xr]={"xref":xr,"name":f[3] or f[4],"subtype":f[2],"embedded":fontfile,"embedding_status":kind}
  pages.append({"page":i+1,"media_pt":list(p.mediabox),"trim_pt":list(p.trimbox),"bleed_pt":list(p.bleedbox),"rotation":p.rotation,"images":images,"widgets":sum(1 for _ in (p.widgets() or [])),"annotations":sum(1 for _ in (p.annots() or [])),"links":len(p.get_links())})
 return {"pages":pages,"fonts":list(fonts.values()),"low_resolution_image_count":sum(x["under300"] for p in pages for x in p["images"]),"unembedded_font_count":sum(f["embedding_status"]=="unembedded-font-file" or f["embedding_status"] in ("type3-glyph-programs-missing","type3-glyph-programs-unverified") for f in fonts.values()),"type3_glyph_program_count":sum(f["embedding_status"]=="type3-glyph-programs-present" for f in fonts.values())}
def box_relative(p,box):
 # Native page coordinates are only reliable here when unrotated and zero-origin.
 require(p.rotation==0 and abs(p.mediabox.x0)<.01 and abs(p.mediabox.y0)<.01,"Rotated or nonzero-origin source requires normalization")
 return fitz.Rect(box)
def boxes(p,bleed,crop):
 media=box_relative(p,p.mediabox);trim=box_relative(p,p.trimbox);bl=box_relative(p,p.bleedbox)
 require(media.contains(trim) and media.contains(bl) and bl.contains(trim),"Invalid page boxes")
 if bleed:
  required=3*MM;delta=[trim.x0-bl.x0,trim.y0-bl.y0,bl.x1-trim.x1,bl.y1-trim.y1]
  require(all(x>=required-.06 for x in delta),"Source lacks real 3 mm bleed; render with bleed in source editor. No white-padding substitute.")
 source=media if bleed or crop else p.rect
 margin=6*MM if crop else 0
 return source,trim,bl,margin
def draw_marks(p,trim,bleed):
 # Marks outside actual bleed; all components separate from artwork.
 g=2*MM; L=3*MM; c=(0,0,0,1)
 for x,sgn in [(trim.x0,-1),(trim.x1,1)]:
  xbase=(bleed.x0 if sgn<0 else bleed.x1)+sgn*g
  for y in [trim.y0,trim.y1]: p.draw_line((xbase,y),(xbase+sgn*L,y),color=c,width=.35)
 for y,sgn in [(trim.y0,-1),(trim.y1,1)]:
  ybase=(bleed.y0 if sgn<0 else bleed.y1)+sgn*g
  for x in [trim.x0,trim.x1]:p.draw_line((x,ybase),(x,ybase+sgn*L),color=c,width=.35)
def translated(box,source,margin):return fitz.Rect(box.x0-source.x0+margin,box.y0-source.y0+margin,box.x1-source.x0+margin,box.y1-source.y0+margin)
def apply_boxes(p,trim,bleed):
 if p.rect.contains(bleed) and bleed.contains(trim):
  p.set_trimbox(trim);p.set_bleedbox(bleed)
 else:raise Reject("Output boxes outside media")
def watermark(p,text,opacity,font):
 if not text:return
 require(isinstance(text,str) and len(text)<=64 and not any(ord(c)<32 or ord(c)==127 for c in text),"Watermark text invalid (64 chars max)")
 require(number(opacity,5,35),"Watermark opacity must be 5–35 percent")
 if any(ord(c)>127 for c in text): require(font,"Select a local font containing watermark glyphs")
 f=fitz.Font(fontfile=str(font)) if font else fitz.Font("hebo")
 require(all(f.has_glyph(ord(c)) for c in text),"Watermark font missing glyph")
 size=min(46,p.rect.width*.8/max(.1,f.text_length(text,fontsize=1)));require(size>=10,"Watermark too long")
 tw=fitz.TextWriter(p.rect);x=(p.rect.width-f.text_length(text,fontsize=size))/2;y=p.rect.height*.5
 tw.append((x,y),text,font=f,fontsize=size);tw.write_text(p,color=(.25,.30,.33),opacity=opacity/100,overlay=True)
def rasterize(src,idx,out,dpi,profile):
 p=src[idx];pix=p.get_pixmap(dpi=dpi,colorspace=fitz.csRGB,alpha=False)
 require(pix.width*pix.height<=120_000_000,"Raster page too large")
 if profile:
  b,transform=profile
  im=Image.frombytes("RGB",(pix.width,pix.height),pix.samples)
  cm=ImageCms.applyTransform(im,transform)
  pix=fitz.Pixmap(fitz.csCMYK,pix.width,pix.height,cm.tobytes(),False)
 page=out.new_page(width=p.rect.width,height=p.rect.height)
 xr=page.insert_image(page.rect,pixmap=pix,keep_proportion=False)
 apply_boxes(page,p.trimbox,p.bleedbox)
 return xr
def outline(src,idx,out):
 p=src[idx];svg=p.get_svg_image(text_as_path=True)
 require("<text" not in svg,"SVG text was not converted to paths")
 try:
  with fitz.open("svg",svg.encode("utf-8")) as f: v=f.convert_to_pdf()
  with fitz.open("pdf",v) as f: page=out.new_page(width=p.rect.width,height=p.rect.height);page.show_pdf_page(page.rect,f,0)
 except Exception as e:raise Reject("Vector SVG conversion failed") from e
 apply_boxes(page,p.trimbox,p.bleedbox)
 require(not page.get_text().strip(),"Residual live text after outline")
 # Actual independent 300 dpi render match. Minor edge antialiasing is expected.
 a=p.get_pixmap(dpi=300,alpha=False);b=page.get_pixmap(dpi=300,alpha=False)
 require((a.width,a.height)==(b.width,b.height),"Outline page dimensions changed")
 aa=np.frombuffer(a.samples,dtype=np.uint8).astype(np.int16);bb=np.frombuffer(b.samples,dtype=np.uint8).astype(np.int16);diff=np.abs(aa-bb)
 mean=float(diff.mean());heavy=float(np.count_nonzero(diff>32)/diff.size)
 require(mean<=1.0 and heavy<=.01,"Outline visual comparison failed; original preserved")
 return {"mean_abs_channel_diff":mean,"fraction_channels_diff_gt32":heavy}
def attach_icc(out,b,xrefs):
 xr=out.get_new_xref();out.update_object(xr,"<< /N 4 /Alternate /DeviceCMYK >>");out.update_stream(xr,b,compress=True)
 for x in xrefs:out.xref_set_key(x,"ColorSpace",f"[/ICCBased {xr} 0 R]")
 intent=out.get_new_xref();out.update_object(intent,f"<< /Type /OutputIntent /S /GTS_PDFX /OutputConditionIdentifier (Custom CMYK) /Info (User selected CMYK ICC profile) /DestOutputProfile {xr} 0 R >>")
 out.xref_set_key(out.pdf_catalog(),"OutputIntents",f"[{intent} 0 R]")
def options_check(o):
 require(isinstance(o,dict),"Options must be a JSON object")
 allowed={"mode","dpi","profile","bleed","crop_marks","pages","watermark","opacity","watermark_font","password","restrict_copy","restrict_print","distribution"}
 require(not(set(o)-allowed),"Unknown print option")
 mode=o.get("mode","live");require(mode in ("live","outline","raster"),"Invalid text mode")
 dpi=o.get("dpi",300);require(dpi in (300,600),"Raster DPI must be 300 or 600")
 for k in ["bleed","crop_marks","restrict_copy","restrict_print","distribution"]:require(k not in o or isinstance(o[k],bool),"Invalid option "+k)
 require(not o.get("profile") or mode=="raster","CMYK+ICC supported only for raster, matching Windows")
 require(not o.get("distribution") or o.get("password"),"Distribution preset requires password")
 if o.get("distribution"):o={**o,"restrict_copy":True,"restrict_print":True}
 pwd=o.get("password")
 require(pwd is None or isinstance(pwd,str) and 1<=len(pwd.encode("utf8"))<=40 and not any(ord(c)<32 or ord(c)==127 for c in pwd),"Invalid password; local PDF engine limit 40 UTF-8 bytes")
 require(pwd or not(o.get("restrict_copy") or o.get("restrict_print")),"Restriction requires password")
 return o,mode,dpi
def process(input_path,output_path,o,manifest=None):
 o,mode,dpi=options_check(dict(o));inp=pathlib.Path(input_path);dest=pathlib.Path(output_path)
 require(inp.is_file() and not inp.is_symlink() and inp.stat().st_size<=256*1024*1024,"Invalid input PDF")
 require(dest.resolve()!=inp.resolve() and not dest.exists() and dest.parent.is_dir(),"Output must be a new file, not input")
 before=hashlib.sha256(inp.read_bytes()).hexdigest()
 profile=icc_profile(o["profile"]) if o.get("profile") else None
 with fitz.open(inp) as src:
  require(src.is_pdf and not src.is_encrypted and not src.metadata.get("encryption") and 1<=len(src)<=2000,"Encrypted/invalid/oversized source")
  selected=page_range(o.get("pages"),len(src))
  if mode!="live" or o.get("crop_marks") or o.get("bleed"):require(all(not src[i].get_links() and not list(src[i].widgets() or []) and not list(src[i].annots() or []) for i in selected),"Flattening interactive annotations/forms/links requires explicit source conversion")
  mid=fitz.open();out=fitz.open();stats=[];xrefs=[]
  for i in selected:
   p=src[i]
   if not o.get("crop_marks") and not o.get("bleed"):mid.insert_pdf(src,from_page=i,to_page=i)
   else:
    require(p.cropbox==p.mediabox,"Physical bleed/crop requires visible media box")
    source,trim,bl,margin=boxes(p,o.get("bleed",False),o.get("crop_marks",False))
    q=mid.new_page(width=source.width+2*margin,height=source.height+2*margin)
    q.show_pdf_page(fitz.Rect(margin,margin,margin+source.width,margin+source.height),src,i,clip=source)
    tr=translated(trim,source,margin);bb=translated(bl,source,margin)
    apply_boxes(q,tr,bb)
    if o.get("crop_marks"):draw_marks(q,tr,bb)
   watermark(mid[-1],o.get("watermark",""),o.get("opacity",13),o.get("watermark_font"))
  if mode=="live":out=mid
  elif mode=="outline":
   for i in range(len(mid)):stats.append(outline(mid,i,out))
  else:
   for i in range(len(mid)):xrefs.append(rasterize(mid,i,out,dpi,profile))
   if profile:attach_icc(out,profile[0],xrefs)
  # Author cross-reference links only AFTER physical page transforms and watermark, BEFORE encryption.
  if manifest is not None:
   require(mode=="live","Linked text requires live output")
   require(manifest["pages"]==len(src),"Reference page manifest mismatch")
   from reference_links import add_links
   index={pg:i for i,pg in enumerate(selected)}
   shifted={"pages":len(selected),"references":[],"toc":[],"external":[]}
   for cat in ("references","toc","external"):
    for original in manifest.get(cat,[]):
     if original["page"] not in index:continue
     v=dict(original);v["page"]=index[v["page"]];p=out[v["page"]];dx=p.trimbox.x0/MM;dy=p.trimbox.y0/MM
     if "sourceY" in v:v["sourceY"]+=dy
     if "rect" in v:v["rect"]=[z+(dx if i%2==0 else dy) for i,z in enumerate(v["rect"])]
     if "targetPage" in v:
      require(v["targetPage"] in index,"Selected page range removes a reference destination")
      v["targetPage"]=index[v["targetPage"]];v["targetY"]+=out[v["targetPage"]].trimbox.y0/MM
     shifted[cat].append(v)
   with tempfile.TemporaryDirectory(prefix="gyo-link-stage-",dir=dest.parent) as td:
    a=pathlib.Path(td)/"base.pdf";b=pathlib.Path(td)/"linked.pdf";out.save(a,garbage=4,deflate=True)
    add_links(a,b,shifted);linked=b.read_bytes()
   out=fitz.open(stream=linked,filetype="pdf")
  kwargs={"garbage":4,"deflate":True}
  if o.get("password"):
   rights=fitz.PDF_PERM_ACCESSIBILITY
   if not o.get("restrict_print"):rights|=fitz.PDF_PERM_PRINT|fitz.PDF_PERM_PRINT_HQ
   if not o.get("restrict_copy"):rights|=fitz.PDF_PERM_COPY
   owner=secrets.token_urlsafe(24);kwargs.update(encryption=fitz.PDF_ENCRYPT_AES_256,owner_pw=owner,user_pw=o["password"],permissions=rights)
  # Use exclusive fresh output. No plaintext staging files. Save to memory then
  # exclusive destination, remove only incomplete files created by this operation.
  data=out.tobytes(**kwargs);require(data.startswith(b"%PDF-"),"PDF serialization failed")
  with fitz.open("pdf",data) as verify:
   if o.get("password"):
    require(verify.is_encrypted and verify.authenticate(o["password"])>0,"Encryption verification failed")
    require(not o.get("restrict_copy") or not verify.permissions&fitz.PDF_PERM_COPY,"Copy flag failed")
    require(not o.get("restrict_print") or not verify.permissions&fitz.PDF_PERM_PRINT,"Print flag failed")
   require(len(verify)==len(selected),"Output page count differs")
   report=preflight(verify)
  require(hashlib.sha256(inp.read_bytes()).hexdigest()==before,"Input changed during operation")
  staged=None
  try:
   fd,staged=tempfile.mkstemp(prefix=".gyobook-print-",suffix=".tmp",dir=dest.parent)
   with os.fdopen(fd,"wb") as f:
    f.write(data);f.flush();os.fsync(f.fileno())
   # Atomic no-overwrite commit. Fail closed if hardlinks are unsupported.
   if os.name=="nt":
    os.rename(staged,dest);staged=None
   else:os.link(staged,dest)
  except FileExistsError:raise Reject("Destination already exists")
  except OSError as e:raise Reject("Atomic output commit failed on destination filesystem") from e
  finally:
   if staged is not None:os.unlink(staged)
  return {"pages":len(selected),"mode":mode,"dpi":dpi if mode=="raster" else None,"cmyk":bool(profile),"outline_checks":stats,"input_sha256":before,"output_sha256":hashlib.sha256(data).hexdigest(),"preflight":report,"permission_notice":"PDF viewer permission flags may be bypassed; not screenshot prevention or absolute DRM."}
def main():
 sys.stdin.reconfigure(encoding="utf-8");sys.stdout.reconfigure(encoding="utf-8")
 p=argparse.ArgumentParser();p.add_argument("input");p.add_argument("output",nargs="?");p.add_argument("--preflight",action="store_true");p.add_argument("--manifest");a=p.parse_args()
 try:
  if a.preflight:
   with fitz.open(a.input) as d: require(not d.is_encrypted,"Encrypted PDF");r=preflight(d)
  else:
   require(a.output,"Output required");r=process(a.input,a.output,json.load(sys.stdin),json.loads(pathlib.Path(a.manifest).read_text(encoding="utf8")) if a.manifest else None)
  print(json.dumps({"ok":True,"result":r},ensure_ascii=False))
 except Reject as e:print(json.dumps({"ok":False,"error":str(e)}));sys.exit(1)
 except Exception as e:print(json.dumps({"ok":False,"error":"Print operation failed: "+type(e).__name__}));sys.exit(1)
if __name__=="__main__":main()

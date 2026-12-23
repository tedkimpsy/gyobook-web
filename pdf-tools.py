import json,sys,os
try: import pymupdf as fitz
except ImportError: import fitz
opts=json.load(sys.stdin)
d=fitz.open(sys.argv[1])
mark=opts.get('watermark','')
if mark:
 for p in d:
  if p.rotation: raise ValueError('rotated pages are not supported for watermark')
  # Use embedded CJK font for Korean and ASCII, not a system-specific raster image.
  r=p.rect; font='korea';size=min(27,max(12,420/max(len(mark),1)))
  area=fitz.Rect(r.x0+25,r.y0+r.height*.47,r.x1-25,r.y0+r.height*.56)
  result=p.insert_textbox(area,mark,fontname=font,fontsize=size,color=(.33,.37,.35),align=fitz.TEXT_ALIGN_CENTER,fill_opacity=.20,overlay=True)
  if result<0:raise ValueError('watermark does not fit into page')
owner=opts.get('ownerPassword','')
user=opts.get('userPassword','')
locked=opts.get('noCopy',False) or opts.get('noPrint',False) or bool(user) or bool(owner)
if locked:
 if not owner:raise ValueError('owner password required')
 perms=fitz.PDF_PERM_ACCESSIBILITY
 if not opts.get('noCopy',False):perms|=fitz.PDF_PERM_COPY
 if not opts.get('noPrint',False):perms|=fitz.PDF_PERM_PRINT|fitz.PDF_PERM_PRINT_HQ
 d.save(sys.argv[2],encryption=fitz.PDF_ENCRYPT_AES_256,owner_pw=owner,user_pw=user,permissions=perms,garbage=4,deflate=True)
else:d.save(sys.argv[2],garbage=4,deflate=True)
d.close()

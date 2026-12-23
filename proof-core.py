import json,sys,base64
import pymupdf as f
from print_core import preflight
try:
 j=json.load(sys.stdin)
 raw=base64.b64decode(j['pdf'],validate=True)
 if not 32<=len(raw)<=48*1024*1024:raise ValueError('PDF size limit')
 with f.open(stream=raw,filetype='pdf') as d:
  if d.needs_pass or not 1<=len(d)<=2000:raise ValueError('Invalid proof PDF')
  n=j.get('page',0)
  if type(n)!=int or not 0<=n<len(d):raise ValueError('Invalid page')
  p=d[n]
  if p.rect.width*p.rect.height*(300/72)**2>50000000:raise ValueError('Page too large for 300 dpi proof')
  im=p.get_pixmap(dpi=300,alpha=False)
  meta=preflight(d) if j.get('first') else None
  if meta:
   for font in meta['fonts']:
    if not font['embedded']:
     kind, value=d.xref_get_key(font['xref'],'CharProcs')
     if kind in ('dict','xref') and value not in ('null','<<>>'):font['embedded']=True
   meta['unembedded_font_count']=sum(not x['embedded'] for x in meta['fonts'])
  print(json.dumps({'page':n,'count':len(d),'png':base64.b64encode(im.tobytes('png')).decode(),'pixels':[im.width,im.height],'mediaPt':list(p.mediabox),'trimPt':list(p.trimbox),'bleedPt':list(p.bleedbox),'report':meta}))
except Exception as e:
 print(str(e),file=sys.stderr);sys.exit(1)

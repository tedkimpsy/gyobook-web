import sys,json,urllib.parse
import pymupdf as f
MM=72/25.4
with f.open(sys.argv[1]) as src:
 options=json.load(sys.stdin);dims=options['dims'];margin=options['margin']
 if margin not in (0,3):raise ValueError('Invalid trim margin')
 if options.get('tailA4') and len(src)>=len(dims):dims=dims+[{'w':210,'h':297}]*(len(src)-len(dims))
 if len(src)!=len(dims):raise ValueError('Unexpected pagination in print source')
 out=f.open()
 for i,d in enumerate(dims):
  w=(d['w']+2*margin)*MM;h=(d['h']+2*margin)*MM;p=src[i]
  links=p.get_links()
  if p.rotation or list(p.annots() or []) or list(p.widgets() or []):raise ValueError('Page geometry requires flat, unrotated source')
  if links and (margin or any(v.get('kind')!=f.LINK_URI or urllib.parse.urlsplit(v.get('uri','')).scheme not in ('http','https') for v in links)):raise ValueError('URI link geometry: only live untrimmed PDF supported')
  if p.rect.width<w or p.rect.height<h:raise ValueError('Source guard area insufficient')
  q=out.new_page(width=w,height=h);clip=f.Rect(0,0,w,h);q.show_pdf_page(clip,src,i,clip=clip)
  if margin:q.set_trimbox(f.Rect(margin*MM,margin*MM,w-margin*MM,h-margin*MM))
  else:q.set_trimbox(q.rect)
  q.set_bleedbox(q.rect)
  for v in links:
   rect=v['from'] & q.rect
   if rect.is_empty:raise ValueError('Link outside page')
   q.insert_link({'kind':f.LINK_URI,'from':rect,'uri':v['uri']})
 out.save(sys.argv[2],garbage=4,deflate=True)


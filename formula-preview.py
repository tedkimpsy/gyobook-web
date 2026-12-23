import sys,fitz,xml.etree.ElementTree as ET
d=fitz.open(sys.argv[1]);w,h=map(float,sys.argv[3:5]);p=d[0];r=fitz.Rect(0,0,w*72/25.4,h*72/25.4)
tight=len(sys.argv)>5 and sys.argv[5]=='tight'
if tight:
 bounds=None
 for block in p.get_text('dict')['blocks']:
  if block.get('type')!=0:continue
  for line in block['lines']:
   for span in line['spans']:
    b=fitz.Rect(span['bbox'])&r
    if not b.is_empty:bounds=b if bounds is None else bounds|b
 for path in p.get_drawings():
  b=fitz.Rect(path['rect'])
  if b.width>=r.width*.98 or b.height>=r.height*.98:continue
  b=fitz.Rect(b.x0-1,b.y0-1,b.x1+1,b.y1+1)&r
  if not b.is_empty:bounds=b if bounds is None else bounds|b
 if bounds is not None:r=fitz.Rect(bounds.x0-8,r.y0,bounds.x1+8,r.y1)&r
if sys.argv[2].endswith('.svg'):
 ET.register_namespace('','http://www.w3.org/2000/svg');ET.register_namespace('xlink','http://www.w3.org/1999/xlink')
 tree=ET.fromstring(p.get_svg_image(text_as_path=True));tree.set('width',str(r.width*25.4/72)+'mm');tree.set('height',str(r.height*25.4/72)+'mm');tree.set('viewBox',f'{r.x0} {r.y0} {r.width} {r.height}');ET.ElementTree(tree).write(sys.argv[2],encoding='utf-8')
else:p.get_pixmap(matrix=fitz.Matrix(300/72,300/72),clip=r,alpha=False).save(sys.argv[2])

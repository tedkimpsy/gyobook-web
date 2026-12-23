"""Compare every shape endpoint/control point exposed by the native GYO and by the compiled vector PDF."""
import json,sys,pathlib,re,math,zipfile,io,urllib.request
import pymupdf
folder=pathlib.Path(sys.argv[1]);url=sys.argv[2];manifest=json.loads((folder/'basic-paths.json').read_text('utf8'));stats={}
def coordinates(drawings):
 out=[]
 for g in drawings:
  for op,*v in g['items']:
   for p in v:
    if isinstance(p,pymupdf.Point):out.append((p.x,p.y))
    elif isinstance(p,pymupdf.Rect):out+=[(p.x0,p.y0),(p.x0,p.y1),(p.x1,p.y0),(p.x1,p.y1)]
    elif isinstance(p,pymupdf.Quad):out += [(q.x,q.y) for q in [p.ul,p.ll,p.ur,p.lr]]
 return out
for id,e in manifest.items():
 d=pymupdf.open(folder/(id+'.pdf'));paths=d[0].get_drawings();assert paths;actual=coordinates(paths);t=iter(e['path'].split());points=[]
 for cmd in t:
  for _ in range({'M':1,'L':1,'C':3,'Z':0}[cmd]):
   x=e['x']+e['w']*int(next(t))/1000;y=e['y']+e['h']*int(next(t))/1000;points.append((x,y))
 dev=max(min(math.hypot(p[0]*25.4/72-x,p[1]*25.4/72-y)for p in actual)for x,y in points)
 assert dev<.001,(id,dev);stats[id]={'point_count':len(points),'max_delta_mm':dev}
raw=(folder/'paint.gyo').read_bytes();req=urllib.request.Request(url+'/api/typst-source',method='POST',data=raw)
with urllib.request.urlopen(req,timeout=260)as r: z=zipfile.ZipFile(io.BytesIO(r.read()));assert z.testzip() is None;src=z.read('document.typ').decode();pdf=z.read('native-proof.pdf');assert 'rgb("13579b73")' in src
d=pymupdf.open(stream=pdf,filetype='pdf');paint=next(x for x in d[0].get_drawings() if x['type']=='fs');assert max(abs(a-b/255)for a,b in zip(paint['fill'],(19,87,155)))<.001;assert abs(paint['width']-2)<.001 and abs(paint['fill_opacity']-115/255)<.0001;assert all(i==1 for i in paint['lineCap'])
(folder/'paint-proof.pdf').write_bytes(pdf);d[0].get_pixmap(dpi=300).save(folder/'paint-300dpi.png')
stats['UI_payload_export']={'lineCap':paint['lineCap'],'lineJoin':paint['lineJoin'],'opacity':paint['fill_opacity'],'stroke_pt':paint['width'],'fill':paint['fill']}
(folder/'shape-proof.json').write_text(json.dumps(stats,indent=2),'utf8');print('all 15 vector shapes; stored endpoint/control points:',sum(g['point_count'] for g in stats.values() if 'point_count'in g),'max delta in mm',max(g['max_delta_mm']for g in stats.values()if'max_delta_mm'in g),stats['UI_payload_export'])

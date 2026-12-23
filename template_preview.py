import sys,fitz,io
from PIL import Image
d=fitz.open(sys.argv[1]);assert 1<=len(d)<=2000
# Native 300dpi page raster; scale down only, not low-res upscaling.
thumbs=[]
for p in list(d)[:4]:
 pix=p.get_pixmap(dpi=300,alpha=False);im=Image.frombytes("RGB",(pix.width,pix.height),pix.samples);im.thumbnail((960,1200),Image.Resampling.LANCZOS);thumbs.append(im)
cols=1 if len(thumbs)==1 else 2;rows=(len(thumbs)+cols-1)//cols
c=Image.new("RGB",(cols*980,rows*1220),(245,247,245))
for n,im in enumerate(thumbs):c.paste(im,((n%cols)*980+(980-im.width)//2,(n//cols)*1220+(1220-im.height)//2))
while True:
 out=io.BytesIO();c.save(out,format='PNG',optimize=True)
 if len(out.getvalue())<=1900000:break
 c=c.resize((max(120,int(c.width*.8)),max(120,int(c.height*.8))),Image.Resampling.LANCZOS)
with open(sys.argv[2],'wb') as f:f.write(out.getvalue())

import pathlib,sys,json
from PIL import Image,ImageDraw,ImageChops
folder=pathlib.Path(sys.argv[1]);out=folder/'sheets';out.mkdir(exist_ok=True)
names=sorted(folder.glob('*-300.png'));w,h=410,297;across,down=3,3
for i in range(0,len(names),across*down):
 sheet=Image.new('RGB',(across*w,down*(h+24)),(232,234,237));d=ImageDraw.Draw(sheet)
 for j,f in enumerate(names[i:i+across*down]):
  im=Image.open(f).convert('RGB');im.thumbnail((460,540));gray=im.convert('L');bound=gray.point(lambda x:255 if x<210 else 0).getbbox()
  if bound:
   a,b,c,e=bound
   # Ignore isolated folio occupying the bottom margin when inspecting diagram details.
   upper=gray.crop((0,0,im.width,round(im.height*.93)));box=upper.point(lambda x:255 if x<210 else 0).getbbox()
   if box:a,b,c,e=box
   im=im.crop((max(0,a-4),max(0,b-4),min(im.width,c+4),min(im.height,e+4)))
  ratio=min((w-12)/im.width,(h-10)/im.height);im=im.resize((max(1,int(im.width*ratio)),max(1,int(im.height*ratio))),Image.Resampling.LANCZOS);x=(j%across)*w;y=(j//across)*(h+24);d.rectangle((x+3,y+2,x+w-3,y+h),fill='white');sheet.paste(im,(x+(w-im.width)//2,y+(h-im.height)//2));d.text((x+8,y+h+4),f.stem,fill=(14,29,30))
 sheet.save(out/f'sheet-{i//(across*down)+1:02d}.jpg',quality=87)
print('images',len(names),'sheets',(len(names)+8)//9)

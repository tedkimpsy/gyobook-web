import sys,fitz
d=fitz.open(sys.argv[1]); w,h=map(float,sys.argv[3:5]);r=fitz.Rect(0,0,w*72/25.4,h*72/25.4)
dpi=int(sys.argv[5]) if len(sys.argv)>5 else 180
if dpi not in (180,300):raise ValueError('Unsupported preview DPI')
d[0].get_pixmap(matrix=fitz.Matrix(dpi/72,dpi/72),clip=r,alpha=False).save(sys.argv[2])

import sys,fitz
d=fitz.open(sys.argv[1]); w,h=map(float,sys.argv[3:5]);r=fitz.Rect(0,0,w*72/25.4,h*72/25.4)
d[0].get_pixmap(matrix=fitz.Matrix(180/72,180/72),clip=r,alpha=False).save(sys.argv[2])

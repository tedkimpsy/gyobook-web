import sys,fitz
d=fitz.open(sys.argv[1])
if d.page_count != 1: raise SystemExit(2)
d[0].get_pixmap(matrix=fitz.Matrix(150/72,150/72),alpha=False).save(sys.argv[2])

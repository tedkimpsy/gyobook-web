"""Same-volume exclusive publish. Windows os.rename fails if destination exists."""
import sys,os,pathlib
if len(sys.argv)!=3:sys.exit(2)
src,dst=map(pathlib.Path,sys.argv[1:])
try:
 if not src.is_file() or src.is_symlink() or dst.suffix.lower()!='.pdf' or src.parent.parent.resolve()!=dst.parent.resolve():raise ValueError('Invalid staged output path')
 if os.name=='nt':os.rename(src,dst)
 else:os.link(src,dst)
except FileExistsError:sys.exit(17)
except Exception:sys.exit(2)

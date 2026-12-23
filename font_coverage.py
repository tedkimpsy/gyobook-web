from pathlib import Path
import os,sys,json,subprocess
from fontTools.ttLib import TTFont,TTCollection
family=sys.argv[1]
if len(family)>120 or any(ord(c)<32 for c in family):raise SystemExit(2)
normalize=lambda s:s.casefold().strip()
def local_files():
 if family=='Pretendard':
  yield from (Path(__file__).resolve().parent/'fonts').glob('Pretendard-*.otf');return
 if os.name=='nt':
  for root in [Path(os.environ.get('WINDIR','C:/Windows'))/'Fonts',Path(os.environ.get('LOCALAPPDATA',''))/'Microsoft/Windows/Fonts']:
   if root.is_dir():
    for p in root.iterdir():
     if p.suffix.lower() in ('.ttf','.otf','.ttc','.otc'):yield p
 elif sys.platform=='darwin':
  for root in [Path('/System/Library/Fonts'),Path('/Library/Fonts'),Path.home()/'Library/Fonts']:
   if root.is_dir():
    for p in root.rglob('*'):
     if p.is_file() and p.suffix.lower() in ('.ttf','.otf','.ttc','.otc'):yield p
 else:
  r=subprocess.run(['fc-list','--format','%{file}\t%{family}\n'],capture_output=True,text=True,timeout=10,check=True)
  for line in r.stdout.splitlines():
   file,sep,aliases=line.partition('\t')
   if sep and normalize(family) in {normalize(s) for s in aliases.split(',')}:yield Path(file)
def matches(font):
 names=font['name'].names
 return normalize(family) in {normalize(n.toUnicode()) for n in names if n.nameID in (1,16,21)}
def coverage(font):
 cmap=font.getBestCmap() or {};weight=int(getattr(font.get('OS/2'),'usWeightClass',400))
 # Only public cmap coverage metadata, never font bytes or manuscript text.
 ranges=[]
 for cp in sorted(cmap):
  if ranges and cp==ranges[-1][1]+1:ranges[-1][1]=cp
  else:ranges.append([cp,cp])
 return {'weight':weight,'hangul':sum(cp in cmap for cp in range(0xAC00,0xD7A4)),'hangulTotal':11172,'latin':sum(cp in cmap for cp in list(range(65,91))+list(range(97,123))),'latinTotal':52,'ranges':ranges}
found=[]
for p in set(local_files()):
 try:
  fs=TTCollection(p,lazy=True) if p.suffix.lower() in ('.ttc','.otc') else TTFont(p,lazy=True)
  fonts=fs.fonts if hasattr(fs,'fonts') else [fs]
  try:
   for f in fonts:
    if matches(f):found.append(coverage(f))
  finally:fs.close()
 except Exception:pass
if not found:print(json.dumps({'known':False,'family':family}));raise SystemExit()
regular=min(found,key=lambda x:abs(x['weight']-400));bold=min(found,key=lambda x:abs(x['weight']-700));print(json.dumps({'known':True,'family':family,'regular':regular,'bold':bold},separators=(',',':')),flush=True)

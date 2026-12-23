#!/usr/bin/env python3
"""Build pinned local Hunspell with system C++ compiler; no network or global installs."""
import hashlib,pathlib,platform,subprocess,tarfile,sys,tempfile,json,os
r=pathlib.Path(__file__).resolve().parent
manifest=json.loads((r/'manifest.json').read_text(encoding='utf8'))
for n,expected in manifest['sha256'].items():
 if n.lower().replace(chr(92),'/').endswith('/hunspell.dll') and sys.platform!='win32':continue
 p=r/n
 if hashlib.sha256(p.read_bytes()).hexdigest()!=expected:raise SystemExit('Checksum failed: '+n)
if sys.platform=='win32':
 if not (r/'bin'/'hunspell.dll').is_file():raise SystemExit('Use prebuilt signed-source Windows DLL or rebuild with MSVC.')
elif sys.platform in ('linux','darwin'):
 target=r/'bin'/('libhunspell.so' if sys.platform=='linux' else 'libhunspell.1.7.6.dylib')
 target.parent.mkdir(exist_ok=True)
 with tempfile.TemporaryDirectory(prefix='gyo-hunspell-build-') as tmp:
  with tarfile.open(r/'source'/'hunspell-1.7.6.tar.gz') as f:f.extractall(tmp,filter='data')
  path=pathlib.Path(tmp)/'hunspell-1.7.6'/'src'/'hunspell'
  files=sorted(path.glob('*.cxx'));assert files
  compiler=os.environ.get('CXX','c++')
  cmd=[compiler,'-std=c++14','-O2','-fPIC','-DBUILDING_LIBHUNSPELL','-I'+str(path),'-shared' if sys.platform=='linux' else '-dynamiclib',*map(str,files),'-o',str(target)]
  subprocess.run(cmd,check=True)
  print('Built '+str(target))
else:raise SystemExit('Unsupported platform')
subprocess.run([sys.executable,str(r/'probe.py')],check=True)

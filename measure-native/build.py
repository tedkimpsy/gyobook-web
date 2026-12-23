import os,subprocess,pathlib
d=pathlib.Path(__file__).parent
s=d.parent.parent.parent/'템플릿화하기'/'R545'/'src'
vc=r'C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat'
result=subprocess.check_output(f'cmd /d /c call "{vc}" >nul && set',encoding='mbcs',errors='replace')
env=os.environ.copy()
for ln in result.splitlines():
 if '=' in ln:
  k,v=ln.split('=',1);env[k]=v
libs='user32 gdi32 comdlg32 shell32 advapi32 ws2_32 bcrypt ntdll userenv kernel32'.split()
cmd=[str(next(pathlib.Path(r'C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Tools\MSVC').glob('*/bin/Hostx64/x64/cl.exe'))),'/nologo','/std:c++17','/utf-8','/EHsc','/Od','/MT','/bigobj','/I'+str(s),'measure-native.cpp',*[str(s/x) for x in ['print_pdf.obj','studio.res','layout.lib']],*[x+'.lib' for x in libs],'/link','/LIBPATH:'+str(s),'/SUBSYSTEM:CONSOLE','/OUT:measure-native.exe']
raise SystemExit(subprocess.call(cmd,cwd=d,env=env))






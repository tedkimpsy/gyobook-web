@echo off
setlocal
cd /d "%~dp0"
call "%ProgramFiles(x86)%\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat" >nul
if errorlevel 1 exit /b 1
cl /nologo /std:c++17 /utf-8 /EHsc /O1 /MT /bigobj engine\chart_cli.cpp /Fo:bin\chart_cli.obj /Fe:bin\chart_cli.exe
if errorlevel 1 exit /b 1
cl /nologo /std:c++17 /utf-8 /EHsc /O2 /MT engine\genogram\cli.cpp engine\genogram\model.cpp engine\genogram\layout.cpp engine\genogram\svg.cpp /Fe:bin\genogram-cli.exe
exit /b %errorlevel%

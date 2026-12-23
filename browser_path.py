#!/usr/bin/env python3
# Locate already installed browser binaries; never install/download/launch.
import os,sys,shutil,pathlib
def executable(path):
 p=pathlib.Path(path).expanduser()
 return str(p.resolve()) if p.is_file() and (sys.platform=='win32' or os.access(p,os.X_OK)) else None
def existing(value):
 return executable(value) or (executable(shutil.which(value)) if shutil.which(value) else None) if value else None
def system_browser():
 if sys.platform=='win32':names=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','chrome.exe','msedge.exe']
 elif sys.platform=='darwin':names=['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/Applications/Chromium.app/Contents/MacOS/Chromium','chromium','google-chrome']
 else:names=['/usr/bin/chromium','/usr/bin/google-chrome','/usr/bin/chromium-browser','chromium','google-chrome','chromium-browser','google-chrome-stable']
 return next((p for x in names if (p:=existing(x))),None)
def playwright_browser(prefer_shell=False):
 try:
  from playwright.sync_api import sync_playwright
  with sync_playwright() as pw:
   full=pathlib.Path(pw.chromium.executable_path);shell_path=None
   # Playwright Chromium and chromium-headless-shell are pinned to the same revision.
   rev=next((a.name.removeprefix('chromium-') for a in full.parents if a.name.startswith('chromium-')),None)
   parent=next((a.parent for a in full.parents if a.name.startswith('chromium-')),None)
   if rev and parent:
    shell=parent/('chromium_headless_shell-'+rev)
    if shell.is_dir():
     for name in ('chrome-headless-shell','chrome-headless-shell.exe','headless_shell','headless_shell.exe'):
      shell_path=next((p for f in shell.rglob(name) if (p:=executable(f))),None)
      if shell_path:break
   return (shell_path or executable(full)) if prefer_shell else (executable(full) or shell_path)
 except Exception:return None
def browser_path():
 if os.getenv('GYO_CHROME'):return existing(os.environ['GYO_CHROME'])
 # Linux PDF work avoids dependency on distro-specific GUI Chrome; prefer pinned installed shell.
 if sys.platform.startswith('linux'):return playwright_browser(True) or system_browser()
 return system_browser() or playwright_browser()
if __name__=='__main__':
 p=browser_path()
 if p:print(p)
 else:sys.exit(1)

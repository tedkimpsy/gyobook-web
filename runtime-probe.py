import os,sys,json,pathlib
try:
 import psutil,pymupdf,PIL,numpy
 from playwright.sync_api import sync_playwright
 with sync_playwright() as p:
  path=os.getenv('GYO_CHROME') or None
  if not path:
   candidates=[p.chromium.executable_path]
   if sys.platform=='win32':candidates+=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe']
   elif sys.platform=='darwin':candidates+=['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
   else:candidates+=['/usr/bin/chromium','/usr/bin/google-chrome','/usr/bin/chromium-browser']
   path=next((x for x in candidates if pathlib.Path(x).is_file()),None)
  if not path or not pathlib.Path(path).is_file():raise RuntimeError('Chromium executable unavailable')
 print(json.dumps({'ok':True,'platform':sys.platform,'browser':path,'psutil':psutil.__version__,'pymupdf':pymupdf.VersionBind,'portable':True}))
except Exception as e:
 print(json.dumps({'ok':False,'error':str(e)[:200]}));sys.exit(1)

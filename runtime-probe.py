import os,sys,json,pathlib
try:
 import psutil,pymupdf,PIL,numpy
 from playwright.sync_api import sync_playwright
 from browser_path import browser_path
 path=browser_path()
 if not path:raise RuntimeError('Chromium executable unavailable; install Playwright Chromium or set GYO_CHROME')
 print(json.dumps({'ok':True,'platform':sys.platform,'browser':path,'psutil':psutil.__version__,'pymupdf':pymupdf.VersionBind,'portable':True}))
except Exception as e:
 print(json.dumps({'ok':False,'error':str(e)[:200]}));sys.exit(1)

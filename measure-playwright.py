import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
chrome,file,timeout=sys.argv[1:4]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=chrome,headless=True,args=['--disable-gpu','--allow-file-access-from-files','--disable-background-networking','--disable-extensions']);p=b.new_page();p.goto(Path(file).as_uri());p.wait_for_function("document.querySelector('#result')?.textContent!=='PENDING'&&!!document.querySelector('#result')?.textContent",timeout=int(timeout));print(p.locator('#result').text_content(),end='');b.close()

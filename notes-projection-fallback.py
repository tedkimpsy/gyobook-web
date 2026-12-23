import sys,pathlib
from playwright.sync_api import sync_playwright
src=pathlib.Path(sys.argv[1]).resolve();chrome=sys.argv[2]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=chrome,headless=True,args=['--disable-gpu','--no-proxy-server','--disable-background-networking','--allow-file-access-from-files'])
 try:
  page=b.new_page();page.route('http://**/*',lambda x:x.abort());page.route('https://**/*',lambda x:x.abort());page.goto(src.as_uri(),wait_until='load');page.wait_for_function('document.querySelector("#result")?.textContent!=="PENDING"',timeout=30000);print(page.locator('#result').inner_text())
 finally:b.close()

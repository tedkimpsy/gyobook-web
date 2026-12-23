from pathlib import Path
import sys,json
from playwright.sync_api import sync_playwright
src=Path(sys.argv[1]).resolve();chrome=sys.argv[2]
assert src.is_file() and src.suffix=='.html'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=chrome,headless=True,args=['--disable-gpu','--disable-background-networking','--disable-extensions','--no-first-run','--no-proxy-server','--allow-file-access-from-files'])
 page=b.new_page();page.route('http://**/*',lambda r:r.abort());page.route('https://**/*',lambda r:r.abort())
 page.goto(src.as_uri(),wait_until='load');page.wait_for_function("document.querySelector('#result')?.textContent?.startsWith('OK:') || document.querySelector('#result')?.textContent?.startsWith('ERR:')",timeout=30000)
 print(page.locator('#result').text_content(),flush=True)
 b.close()

"""Local Chromium print fallback for process launch failures. Same generated HTML."""
import sys,pathlib,re
from playwright.sync_api import sync_playwright
src=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();chrome=sys.argv[3]
assert src.is_file() and src.suffix==".html" and out.suffix==".pdf" and src.parent==out.parent
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=chrome,headless=True,args=["--disable-gpu","--disable-background-networking","--no-proxy-server","--disable-extensions"])
 page=b.new_page();page.route("http://**/*",lambda route:route.abort());page.route("https://**/*",lambda route:route.abort());page.goto(src.as_uri(),wait_until="load");page.evaluate("document.fonts.ready");page.evaluate("window.__gyoChartGlyphReady || Promise.resolve(true)");page.wait_for_timeout(200);
 session=page.context.new_cdp_session(page);session.send("DOM.enable");session.send("CSS.enable");root=session.send("DOM.getDocument")["root"]["nodeId"];norm=lambda s:re.sub(r"[\W_]+","",s.casefold());seen=set()
 for node in session.send("DOM.querySelectorAll",{"nodeId":root,"selector":"[data-required-font]"})["nodeIds"]:
  attrs=session.send("DOM.getAttributes",{"nodeId":node})["attributes"];name=dict(zip(attrs[::2],attrs[1::2])).get("data-required-font","");key=norm(name)
  if not key or key in seen:continue
  ink=session.send("DOM.querySelector",{"nodeId":node,"selector":".baseline-ink"})["nodeId"]
  fonts=session.send("CSS.getPlatformFontsForNode",{"nodeId":ink or node})["fonts"]
  # CDP reports no platform fonts on the enclosing SVG/object node, even
  # when actual vector text is rendered. Inspect its text/span children.
  if not fonts:
   for child in session.send("DOM.querySelectorAll",{"nodeId":ink or node,"selector":"text,tspan,.rich-run"})["nodeIds"]:
    fonts+=session.send("CSS.getPlatformFontsForNode",{"nodeId":child})["fonts"]
  if not fonts:continue
  seen.add(key)
  if not any(key in (norm(f.get("familyName","")),norm(f.get("postScriptName",""))) or (key=="pretendard" and f.get("isCustomFont") and norm(f.get("postScriptName","")) in {"pretendardregular","pretendardmedium","pretendardsemibold","pretendardbold"}) for f in fonts):
   print("Explicit font unavailable: "+name,file=sys.stderr);b.close();sys.exit(2)
 overflow=page.evaluate(r'''()=>Array.from(document.querySelectorAll('[data-flow-story]')).flatMap(n=>{let box=n.getBoundingClientRect(),ink=n.querySelector('.baseline-ink')||n,w=document.createTreeWalker(ink,NodeFilter.SHOW_TEXT),t,bottom=-Infinity;while(t=w.nextNode()){let a=t.data.search(/\S/u),b=t.data.replace(/\s+$/u,'').length;if(a<0||b<=a)continue;let r=document.createRange();r.setStart(t,a);r.setEnd(t,b);for(let q of r.getClientRects())bottom=Math.max(bottom,q.bottom)}return bottom>box.bottom+.25?[{page:n.dataset.flowStory,overflow:Math.round((bottom-box.bottom)*100)/100}]:[]})''')
 if overflow:
  print("Flow clipped: "+",".join(str(x["page"])+"p" for x in overflow),file=sys.stderr);b.close();sys.exit(3)
 if page.locator('[data-wisc-cell]').count():
  helper=(pathlib.Path(__file__).parent/'public'/'wisc-cell-fit.mjs').read_text(encoding='utf8')
  helper=re.sub(r'^import .*?;\s*', '', helper, flags=re.M)
  helper=re.sub(r'^export ', '', helper, flags=re.M)
  bad=page.evaluate('()=>{'+helper+";return Array.from(document.querySelectorAll('[data-wisc-cell]')).filter(n=>!wiscOneLine(n.dataset.wiscValue,Number(n.dataset.wiscWidth),getComputedStyle(n))).map(n=>n.dataset.wiscCell)}")
  if bad:
   print("WISC clipped: "+",".join(bad),file=sys.stderr);b.close();sys.exit(4)
 page.pdf(path=str(out),print_background=True,prefer_css_page_size=True,display_header_footer=False);b.close()

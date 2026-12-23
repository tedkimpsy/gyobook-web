from pathlib import Path
import csv,json,os,subprocess,time,urllib.request,sys
from playwright.sync_api import sync_playwright
import pymupdf
ROOT=Path(__file__).resolve().parent.parent
OUT=Path(os.environ.get("GYO_QA_OUT",str(ROOT/"qa-output"/"slash28")))
OUT.mkdir(parents=True,exist_ok=True)
PORT=int(os.environ.get("GYO_QA_PORT","8958"));URL=f"http://127.0.0.1:{PORT}"
data=json.loads((ROOT/"public/native-slash.json").read_text(encoding="utf8"))
flags={"creationflags":subprocess.CREATE_NO_WINDOW} if os.name=="nt" else {}
s=subprocess.Popen([os.environ.get("GYO_NODE","node"),"server.mjs"],cwd=ROOT,env={**os.environ,"PORT":str(PORT),"GYO_PORTABLE":"1","GYO_JOB_MODE":"portable"},**flags)
try:
 for _ in range(100):
  try:
   with urllib.request.urlopen(URL+"/api/features",timeout=.5) as response:
    if response.status==200:break
  except OSError:time.sleep(.3)
 else:raise RuntimeError("server startup failed")
 with sync_playwright() as w:
  opts={"headless":True}
  if os.environ.get("GYO_CHROME"):opts["executable_path"]=os.environ["GYO_CHROME"]
  elif os.name=="nt":opts["channel"]="chrome"
  else:opts["args"]=["--no-sandbox"]
  b=w.chromium.launch(**opts);p=b.new_page(viewport={"width":1440,"height":900},accept_downloads=True);errs=[];p.on("pageerror",lambda e:errs.append(str(e)));p.goto(URL);p.wait_for_function("!document.body.classList.contains('is-starting')");p.locator("[data-add=text]").click();p.locator("textarea").last.press("/");p.locator(".native-slash-text-crop").wait_for();ids=p.locator(".native-slash-row").evaluate_all("x=>x.map(y=>y.dataset.nativeId)");assert ids[:36]==[str(r["id"]) for r in data["groups"]["0"]];assert ids[36:]==["web:date","web:draw-shape"];p.screenshot(path=str(OUT/"root.png"));assert p.locator(".native-slash-more").is_visible()
  results=[];search=p.locator(".native-slash-search")
  for row in data["rootSearch"]:
   search.fill(row["label"]);matches=p.locator(".native-slash-row").evaluate_all("rs=>rs.map(r=>({id:r.dataset.nativeId,disabled:r.getAttribute('aria-disabled')}))");m=next((x for x in matches if x["id"]==str(row["id"])),None);results.append({"id":row["id"],"label":row["label"],"route":row["webRoute"],"found":bool(m),"enabledBlank":bool(m and m["disabled"]=="false"),"test":"rendered UI capability; not execution"})
  assert all(x["found"] for x in results)
  with (OUT/"coverage.csv").open("w",encoding="utf-8-sig",newline="") as f:c=csv.DictWriter(f,fieldnames=results[0].keys());c.writeheader();c.writerows(results)
  search.fill("");p.locator('.native-slash-row[data-native-id="806"]').click();p.locator('.native-slash-row[data-native-id="28502"]').click();assert p.locator(".native-slash-row").count()==38;p.locator('.native-slash-row[data-native-id="1614"]').click();p.locator(".chart-layout").wait_for();p.keyboard.press("Escape");p.wait_for_timeout(150);assert p.evaluate("document.activeElement.tagName")=="TEXTAREA"
  p.locator("textarea").last.press("/");p.locator('.native-slash-row[data-native-id="824"]').click();p.locator('.native-slash-row[data-native-id="826"]').click();p.locator('.native-slash-row[data-native-id="677"]').hover();p.locator(".native-slash-preview-body .template-paper").wait_for();p.wait_for_timeout(100);p.screenshot(path=str(OUT/"nested.png"));p.locator('.native-slash-row[data-native-id="677"]').click();p.locator(".slash-native-variants").wait_for();p.locator(".slash-native-variant").first.click();p.locator("#confirm").click();p.wait_for_function("!document.getElementById('modal').open")
  with p.expect_download() as dl:p.locator("#save").click()
  g=OUT/"v42.gyo";dl.value.save_as(g);r=p.request.post(URL+"/api/pdf?wrap=keep",data=g.read_bytes(),timeout=90000);assert r.ok,r.text();(OUT/"v42.pdf").write_bytes(r.body());d=pymupdf.open(stream=r.body(),filetype="pdf");d[0].get_pixmap(dpi=300).save(OUT/"v42-300.png");assert len(d)==1
  p.reload();p.wait_for_function("!document.body.classList.contains('is-starting')");p.set_viewport_size({"width":390,"height":844});p.locator("[data-add=text]").click();p.locator("textarea").last.press("/");p.locator(".native-slash-text-crop").wait_for();rect=p.locator(".gy-native-slash").bounding_box();assert rect["x"]>=0 and rect["x"]+rect["width"]<=390.1;p.screenshot(path=str(OUT/"mobile.png"));assert not errs,errs;b.close()
  print(json.dumps({"root":36,"webExtensions":2,"search":len(results),"found":sum(x["found"] for x in results),"enabledBlank":sum(x["enabledBlank"] for x in results),"actualPdfPages":len(d),"errors":errs},ensure_ascii=False))
finally:s.terminate();s.wait()

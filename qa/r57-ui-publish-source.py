import pathlib,sys,os,zipfile,json
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1];url,out=sys.argv[1],pathlib.Path(sys.argv[2]).resolve();out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.getenv('GYO_CHROME')or None);p=b.new_page(viewport={'width':2200,'height':1340},accept_downloads=True);errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.goto(url);p.wait_for_function("!document.body.classList.contains('is-starting')")
 p.locator('#file').set_input_files(root/'qa/geometry.gyo');p.locator('.paper .element').first.wait_for();p.locator('#pdf').click();p.get_by_role('button',name='바로 내보내기',exact=True).click();p.get_by_text('인쇄용 고급 설정',exact=True).click();p.get_by_label('문자',exact=True).fill('교재공방 QA');p.get_by_label('불투명도 (%)',exact=True).fill('99');p.locator('#confirm').click()
 p.get_by_text('워터마크 불투명도를 5~35% 사이의 정수로 입력하세요.',exact=True).wait_for();p.screenshot(path=str(out/'watermark-validation.png'));p.locator('#cancel').click()
 p.locator('#file').set_input_files(root/'templates/001.gyo');p.locator('.paper .element').first.wait_for();p.locator('#commands').click();p.locator('.gcp-search input').fill('Typst');p.locator('.gcp-row[data-command-id="6"]').click()
 with p.expect_download(timeout=190000)as dl:p.locator('#confirm').click()
 dl.value.save_as(out/'source-ui.zip');z=zipfile.ZipFile(out/'source-ui.zip');assert z.testzip()is None and b'curve.cubic(' in z.read('document.typ');assert not errs,errs;b.close()
(out/'ui-publish-source.json').write_text(json.dumps({'watermarkInvalidPrevented':True,'sourceZIPViaMenu':True,'pageerrors':errs}),'utf8');print('UI pass')

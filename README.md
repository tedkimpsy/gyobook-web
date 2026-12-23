# Gyobook Web / 교재공방 Web R0.4.28

Public repository for independent QA of the Gyobook Web editor. This is the stable Web R0.4.28 review source with the complete project-authorized template bank, not the Windows native editor or an Electron package. There is no user account backend, cloud upload service or live public deployment.

## 최신 검토판 / Current stable review

**Web R0.4.28** — [고정 소스 태그 / immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.28). 원본 공개판은 별도 Windows 프로그램이나 Electron 실행 패키지가 아니라 웹 편집기 소스 및 검수 자료입니다.

- 원본 GYO 템플릿 950종 및 자산 72개(1,022개 SHA-256 일치)를 유지했습니다. Windows 원본에서 너비 172mm로 생성한 `/` 메뉴 전용 삽입 자료 128개를 별도 추가했습니다. 기존 bank에 합산하지 않으며 `native-slash-source-manifest.json`에서 확인할 수 있습니다.
- Windows 원본 `/` 메뉴: 루트 36개, 기본 18개 그룹(303행), 검색 276개, 원본 검색 비교 666/666 일치. 웹 검색 UI 276/276 확인, 빈 문서에서 271개 활성(하위 메뉴 포함), 5개 비활성. 모든 기능의 모든 동작이 검증된 것은 아닙니다. 현재 선택에 따른 실제 메뉴 확장 7종도 반영했습니다.
- 도형의 `GYO_SIZED`, 300ppi로 조정한 이미지, 가계도(`GYO_GENOGRAM`)가 있는 문서에 표·마인드맵·임상·일반 서식 삽입을 각각 12개 조합으로 검증했습니다. GYO 저장 및 재열기 바이트 일치 12/12, Web PDF 18쪽 300 DPI 확인, Windows R54.5 원본 재열기/저장/PDF 12/12 통과. 시험지·참조·주석 등의 보호 규칙은 유지합니다.
- 독립 Linux 검수: Windows 실행 파일 없이 C++ 차트·가계도 엔진과 Hunspell을 새로 빌드했고 런타임 환경변수 강제 지정 없이 실행했습니다. 원본 bank 1,022개 및 전용 삽입 자료 128개 SHA-256 일치. 실제 PDF 5건(14쪽, 300 DPI), 학생용 정답 비노출, 부호와 페이지 참조, 체크박스 및 실행 취소/다시 실행 확인. `/` 메뉴 276/276 검색, 271개 활성(하위 메뉴 포함), 차트 하위 메뉴 38개, 취소 후 커서 복귀, V42 실제 저장·PDF 1쪽, 모바일 390px 화면 범위, JavaScript 오류 0건. 총 PDF 15쪽(별도의 체크박스 PDF 1쪽 포함 전), 271개를 모두 실행했다는 뜻은 아닙니다.
- 기존 임상 프로파일, 체크박스 정렬, 도형/레이어 편집 개선을 반영했습니다. 미 구현·미검증 항목은 115개 기능 점검표와 `native-slash-coverage.csv`를 참조하세요. Mac 실물, 물리 IME 및 모든 기능의 완전한 일대일 호환성은 아직 검증되지 않았습니다. PDF 이미지 물리 좌표의 정밀도 개선은 후속 검토판에 별도로 진행 중이며 이 판에는 포함하지 않았습니다.

**Run locally:** follow the Windows/Linux/macOS steps below. `python qa/smoke-review.py` runs synthetic smoke cases; `python qa/native-slash-review.py` exercises the actual menu, search coverage and representative native insertion/PDF; `python qa/metadata-placement-review.py` exercises the 12 mixed-insertion combinations using three synthetic origins. The Windows public-checkout smoke covered 4 PDF cases (10 pages), all 276 menu search entries, and a representative nested V42 insertion/PDF; JavaScript errors: 0. Independent Linux gate rebuilt C++ chart/genogram and Hunspell with zero Windows binaries, verified 1,022 canonical and 128 separate native assets, five baseline PDFs (14 pages at 300 DPI), and actual slash V42 PDF (1 additional page), responsive mobile and caret return, checkbox Enter/Undo/Redo; JavaScript errors: 0. This is a review edition, not a claim of full native-platform parity or execution of all 271 enabled entries. The 128 width-specific native sources are separate from the unchanged 1,022 canonical bank files. The raster PDF coordinate precision improvement remains a separate follow-up, not shipped here.

## Start locally
- Prerequisites: Node.js 24.x, Python 3.12, Typst 0.15.1 for formula/annotation preview and optional features, and Chrome/Chromium. Python packages are pinned in requirements-portable.txt. Install with python -m pip install -r requirements-portable.txt, then python -m playwright install chromium. For non-default executables set GYO_NODE, GYO_PYTHON, GYO_TYPST and GYO_CHROME. No third-party browser/Python/Electron runtime bundles are redistributed here.
- Windows: double-click Start-Web-Portable.cmd. Common chart/genogram Windows binaries are included with their project source (engine/); if rebuilding, build_engine.cmd uses Visual Studio Build Tools 2022. Local Windows system fonts are detected when available, not distributed.
- Linux/macOS: install Node.js 24.x, Python 3.12 with venv support, and a C++17 compiler. Typst 0.15.1 is available from the [official Typst releases](https://github.com/typst/typst/releases); install the binary for your platform and put it on PATH. The local Hunspell shared library is built from the bundled, pinned source (no system Hunspell developer headers required). From the checkout root:

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-portable.txt
python -m playwright install chromium
# On Linux, if Chromium system libraries are missing, use:
# python -m playwright install --with-deps chromium
sh build_engine.sh
python SpellModules/Spellcheck_PoC/build_spell.py
python SpellModules/Spellcheck_PoC/probe.py
python runtime-probe.py
sh start-web-portable.sh
```

The launcher discovers Chromium using the selected Python environment and respects GYO_NODE, GYO_PYTHON, GYO_TYPST and GYO_CHROME where applicable. The browser dependency installation may require administrative authorization. Hunspell-backed spelling does not require optional Kiwi; spacing correction may remain unavailable without Kiwi.
- Browse the localhost URL printed by the server; never expose its local-only interface to an untrusted network.
- Run python qa/smoke-review.py to verify local PDF generation: 2-page mixed orientation, student-only exam, signed NPS chart and 22 formulas (6 pages). Uses synthetic GYO fixtures only, temporary output and 300 DPI page renders. No upload.

## Materials and independent QA
950 original GYO templates and 72 assets (1,022 files total) are included with the project owner's public redistribution confirmation. review-bank-integrity.json records their exact SHA256 hashes; project native cover data and separate public assets are also included. Original source attribution for maps, open fonts and dictionaries is retained. 115-function assessment matrix is functional-spec-web-115.csv; it is not a claim all functions are complete. All QA documents under qa/ are synthetic, not personal clinical records.

Recommended testing: Korean paragraph wrapping and caret; chart and diagram editing; table merge/split; grouping and per-object editing; page flow and exam role separation; save/reopen GYO; 300 DPI PDF physical layout; cancellation/overwrite; visual quality and usability. Explicitly distinguish observed pass, failure and untested.

Previous R0.4.22 tagged baseline reproducibility: fresh Linux R0.4.22 source+bank checkout verified the complete bank, rebuilt common engines, actual H2/DVPRS empty1p and populated2p save/reopen byte-identical and physical A4 PDF; archive API336 + UI modal, no JS errors in that scoped run. Independent Windows review checkout smoke 4 cases/10 pages, student answer/explanation secrets absent, signed NPS minus/plus labels preserved. Full Windows/Mac/Linux/115 feature parity is not asserted.

## Rights and scope
The project owner makes this source available for public review/testing. No general open-source license is assigned to the project's own application source by this repository. Third-party components retain their existing licenses and attribution; see THIRD-PARTY-NOTICES.md and included license documents. No personal records, credentials, access logs, proprietary system fonts, or large third-party runtime bundles are included. This is a review source, not a signed installer or commercial product distribution.

## R0.4.23 changes
Latest stable core updates: mixed one/two/three-column document flow, footnote and reference anchors, list/rich editing, path-node and timeline editors, genogram and grid handling. The original bank is unchanged (950 GYO, 72 assets). Additional synthetic fixtures are qa/r0423-*.gyo. The prior source is preserved by tag web-r0.4.22.

## R0.4.24.1 changes

Browser discovery now uses the selected Python environment and automatically locates the installed Chromium. Linux/macOS launcher honors runtime overrides and active venv. The editor waits for actual default font loading, preserves selection and adds local Save As/PDF location UI where supported, explicit shape fill opacity and improved command/menu behavior. Independent R0.4.24.1 Linux verification: 1,022 bank SHA-256 checks, C++ engines and bundled Hunspell built locally, browser/Typst discovered from the activated environment, 556 template entries and 5 synthetic PDF cases (14 pages) verified at 300 DPI with no JavaScript errors in that scoped run. The previous stable source remains under tag web-r0.4.23. System fonts are not redistributed. Native Windows program and Electron runtime are separate projects.

## R0.4.25 changes

External QA fixes: compact ribbon More menu and responsive side panels, keyboard and editor focus, local file chooser/save, blank-document font and paragraph-format guard, font prioritization and Korean example, clipboard and table controls, actual chart/diagram preview, footnote and endnote edits, mixed flow, mindmap, clinical layout, and print-watermark Korean error messages. The public source remains a review edition, not a claim of complete feature parity. Source fixtures for independent regression are qa/r0425-*.gyo. The template bank is unchanged: 950 GYO and 72 assets (1,022 SHA-256 entries). Prior release tags remain available, including web-r0.4.24.1 and web-r0.4.24.1-docs.

## R0.4.25.1 cross-reference hotfix

A document with cross-references but no generated table of contents previously could be rejected during PDF export. TOC slot capacity validation now runs only when the TOC is enabled; active TOC missing/overflow protection remains. Synthetic fixtures are qa/r04251-handbook-reference.gyo, qa/r04251-toc-8.gyo, and qa/r04251-toc-45.gyo. This revision supersedes the unshipped R0.4.25 candidate.

## R0.4.27 changes

This release supersedes the unshipped R0.4.26 candidate. It combines gallery and responsive modal/side-panel UI improvements, font keyboard navigation and actual fit-to-window 300 DPI proof, image insertion and ratio handling, grouped spell review, checkbox keyboard and deletion/Undo/Redo, precise numeric property commit and Escape/invalid-input protection, table insertion reference labels, formula editing and native chart engine diagnostics. Valid chart output is unchanged when diagnostic mode is enabled; invalid data reports row/column errors. The common chart CLI source and corresponding Windows project binary are updated together; Linux/macOS use sh build_engine.sh. Synthetic formula fixtures are qa/r0427-*.gyo; use qa/chart-diagnostic-review.py to compare 42 catalog legacy/diagnostic cases locally (all return statuses must agree; successful SVGs must match byte-for-byte). Independent Linux gate: all 1,022 bank hashes, engine and Hunspell built without Windows helpers, five actual 300 DPI PDF cases (14 pages), checkbox Enter and Delete/Undo/Redo, no JS errors in scoped runs. These are review results, not a claim of full Windows/Mac/Linux parity. Previous public release web-r0.4.25.1 and older tags remain available.

## R0.4.28 changes

Native slash root ordering, cascade/search and hover previews use the actual R54.5 catalog, including context-sensitive entries. Exact native insertion assets are separately SHA-listed. Existing documents with valid SIZED or GENOGRAM metadata are accepted by append-only insertion, with typed validation and protected references/exams/notes still fail-closed. See the current review section above for scoped actual results. R0.4.27 remains immutable at its prior tag.

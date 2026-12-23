# Gyobook Web / 교재공방 Web R0.4.27

Public repository for independent QA of the Gyobook Web editor. This is the stable Web R0.4.27 review source with the complete project-authorized template bank, not the Windows native editor or an Electron package. There is no user account backend, cloud upload service or live public deployment.

## 최신 검토판 / Current stable review

**Web R0.4.27** — [고정 소스 태그 / immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.27), commit `d58f9eb0128e1e7281ebed0486686f7abc64e2c0`.

- 현재 공개판은 웹 편집기 소스 및 검수 자료입니다. Windows 네이티브 편집기나 Electron 실행 패키지, 온라인 배포 서비스가 아닙니다. 실제 이용 전 아래 실행 및 설치 절차를 따라주세요.
- 포함: 원본 GYO 템플릿 950종과 자산 72개(총 1,022개 SHA-256 일치), 115개 기능 점검표 및 합성 QA 원고. 기존 버전 태그는 유지합니다.
- 독립 Linux 검수: Windows 실행 파일 없이 C++ 엔진과 Hunspell을 빌드하고 브라우저 자동 탐색으로 실행했습니다. 300 DPI 실제 PDF 5건(14쪽), 학생용/교사용 분리, 표기 부호, 참조, 체크박스 입력 및 삭제/실행 취소/다시 실행을 검증했으며 해당 검수 중 JavaScript 오류 0건입니다. 별도 Windows 차트 진단 검수는 42개 카탈로그 사례의 반환 상태를 비교했고, 성공한 41개 SVG가 바이트 단위로 일치했습니다.
- 미완료: `/` 메뉴는 현재 23개 일반 항목에서 전체 도구로 연결되는 구조입니다. Windows 원본의 전체 계층형 메뉴와 모든 기능의 일대일 일치는 아직 구현 중입니다. 외부 QA에서 제기된 고급 혼합 삽입 문제도 최신판에서 재검증 중입니다. R0.4.28은 현재 공개되지 않았습니다.

**Run locally:** follow the Windows and Linux/macOS instructions below. The independent QA workflow is `python qa/smoke-review.py`; for chart diagnostics use `python qa/chart-diagnostic-review.py`. This release is a review edition with scoped verification, not a claim of full native parity. The `/` menu currently has 23 generic entries plus a handoff to the complete-tools panel; exact native menu hierarchy and advanced mixed-insertion regressions remain under active review. No R0.4.28 release is published.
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

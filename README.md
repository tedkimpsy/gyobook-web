# Gyobook Web / 교재공방 Web R0.4.57.3

Public repository for independent QA of the Gyobook Web editor. This stable review source includes the complete project-authorized template bank; it is not a native Windows or Electron package, user-account backend, or live public deployment.

## R0.4.57.3 (2026-12-24 KST)

- Editor-only zoom: Ctrl/Command +/−/0 (including number pad) and Ctrl/Command-wheel zoom the document rather than the browser or Electron chrome. The ribbon and sidebars keep their size; the pointer anchor and active text draft survive zoom. Modal text entry and IME composition are protected.
- Writing mode: temporary editing guides appear on intentional block selection or hover; no persistent body-text edges or proofreading badges. Drag a supported paragraph or compound block by its grip, between supported frames, columns or pages. Free placement supports whole-group movement and eight directional resize handles for eligible objects, with image aspect ratio preservation. Protected or overlapping layouts remain guarded rather than silently rewritten.
- Direct table-cell editing and full-cell hit testing (including padding and merged-cell anchors); Tab/Shift+Tab navigation, Ctrl+Enter commit, Escape cancel, live row-height preview, and retained table wizard. Enter/F2 enters the editing path of supported structured objects.
- Keyboard editing: select/copy/cut/paste across a supported logical multi-page paragraph, with fixed non-body objects retained; ordinary and rich text edit history; literal slash within text; first character in an empty document handled without inserting an unwanted blank item.
- Proofreading is on demand. No automatic text analysis request or native spelling underline while typing; use the separate spelling command or choose review, immediate export, or cancel just before PDF export. A review opens the existing checker and requires explicit continuation to the PDF options. Protected exam/workbook content is never submitted to the general document checker; its supported editing dialogs remain the appropriate review scope.
- Original document and template assets are unchanged. PDF standard output, exam privacy, history and file roundtrip remain regression gates. Physical monitor, physical Korean IME, printing and macOS are not part of this software-only review. This release improves specific Windows-to-Web behavior gaps, not a claim of identical behavior for all native workflows.

## R0.4.57.2 (2026-12-24 KST)

The runtime review badge now displays its actual release version. No document, renderer, layout, template, asset, or feature code has changed from R0.4.57.1.

## R0.4.57.1 reference and final software QA (2026-12-24 KST)

- Dynamic figure/table references can now be inserted within a known safe existing ordinary paragraph frame even when later captions or a live table of contents prevent reflow. A genuine lack of space, a chapter-heading target, or no valid cursor position is disabled before application. No arbitrary downstream reflow is permitted.
- Real before/after browser regression: six conditions, 12 runs. Ordinary, protected caption prefix and live TOC prefix all save/reopen/Undo/Redo and export; pages 4/4/5, all later 3/3/4 pages' RGB pixels unchanged at 300 dpi, existing element positions and links preserved, one additional valid link. Four actual TOC positions/destinations preserved. Invalid room/heading/selection cases all source unchanged.
- On the exact R0.4.57 tag, slash dispatch 342 routes x four document contexts = 1,368, 291 unique command IDs; 1,169 active / 199 blocked, 814 wizard open/cancel, 81 immediate mutations all undo/redo byte-identical, no page exceptions or unexpected changes; separate 10 conditional routes and dynamic references. This is not 1,368 unique features or exhaustive arbitrary wizard data combinations. The earlier 379 IDs x four full-menu contexts were checked on the R0.4.56 plus correction candidate, not falsely attributed to the exact .57 tag. 212 actual insertion workflows: 194 ordinary, 16 exam starts and 2 context-dependent insertion/edit paths; history/reopen verified where applicable.
- All previous .57 fixes, source bank files, and standard PDF output retained. Physical printer, monitor, and hardware Korean IME are not tested in this phase; optional editable Typst is an independent typesetting route (ordinary PDF is the editor-matching route). The long-document whole commit remains in seconds despite fast first display and latest-revision safety. The macOS native prototype remains parked per user direction.

## R0.4.57 software review (2026-12-24 KST)

R0.4.56 is retained as an independent immutable baseline. This review is for the local Web editor; the native Windows application and experimental macOS app are not replaced.

- Long-document reflow: on a synthetic 81-page manuscript, the final optimization's median full layout commit was 2.03 seconds (range 1.81–2.42 seconds), first input display 6.1–8.6 ms. The older .56 measured 6.45/9.03 seconds on the same shared Windows host. Latest-revision Save/Export/Undo preserved GYO, page breaks, line breaks and 31,538 word tokens; intentional glyph-position adjustments change some ink pixels. These are measured samples, not a guaranteed latency or physical 60 fps claim.
- Compound layout: explicit safe paragraph insertion, landscape/multi-column reflow with fixed objects, linked image/caption movement and same-region guides. Guarded unsupported combinations are not silently moved. 8 actual drag conditions at DPR1/2 and 100/125/150/200% zoom snapped to exactly 19 mm with Undo/Redo.
- Korean typography: conservative compound particle/ending protection, actual 32 structured conditions, 16 long-text policy conditions, 90 Enter/Backspace editing trials. For the measured 846 Korean glyph origins, final PDF x positions exactly match the common render grid; y extraction residual up to 0.00012207 pt and window-coordinate inverse transform up to 0.00119019 pt remain separate. This does not mean pixel-identical physical monitor rendering.
- Exam: actual authoring of 16 supported types in one/two columns; 8 role outputs (35 pages). Student editions exclude answers/explanations; teacher and separate key retain all 16 when requested, configured omission respected. Protected mixed guide pages, student-visible answer-key references, square O/X selection, consistent O/X spacing, same-column compaction, long-answer safe separation, and same-section reorder/delete with confirmation and history. Arbitrary cross-section edits remain guarded.
- Editable Typst source: 932 of 950 canonical templates compile, 949 pages rendered at 300 dpi, 18 protected exam templates deliberately blocked. 16,286 audited source text objects preserved, 2,884 vector start points checked; 120 newly admitted source types were also individually downloaded as actual HTTP ZIPs, and representative new builder types edited and recompiled. The ordinary PDF uses the shared screen layout; the optional editable Typst export intentionally enables separate typesetting, so text metrics and placement can differ based on engine/font. Use the ordinary PDF for matching the editor screen. Installed OS fonts are opt-in and are not redistributed.
- Chart: 42 types + 9 alternate orientations edited through real wizards, save/reopen/history/PDF; invalid cells block Apply and valid correction recovers it. Original 950 GYO and 72 asset hashes unchanged. Fourteen known clinical template folio collisions can be repaired in a separate copy, not by changing the canonical bank.
- Print: 300-dpi proof equals the printed PDF raster proof, 600-dpi CMYK with ICC, outline, AES-256 test permissions, valid/invalid page range, protected student output; actual paper and monitor/IME hardware tests remain deferred. Windows local user data and OS font bytes are not included in this public update. Real tests confirmed bounded temporary-file cleanup and fail-closed output on persistent file locking.
- Menu/UI: command palette keyboard/focus, responsive layout, stale async dialog prevention, chart autofit race and actual page navigation; 379 catalog IDs × 4 contexts were dispatched with outcomes distinguished. **Additional individual insertion/slash route QA continues separately**, not represented as completed by the catalog count.
## 이전 안정판 / Previous stable review

**Web R0.4.56** — [immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.56). Canonical 950 GYO/72 assets SHA1,022, native128 + special14/counsel11 + clinical22 and refined32 unchanged. Original GYO/template preservation; no new runtime dependency.
- Native slash submenu pointer/hover 안정화: 실제 1366/1024 widths 12 submenus each, 50 hovers, 1,504 rAF per viewport same bbox; click/End/Enter/ArrowLeft/Cancel 9/9 at 1366/1024/390 source exact. This is not physical60fps measurement.
- 자유 배치 actual page-rail lazy thumbnails: 6p chart/table/image/mixed orientations; current/reorder/duplicate/UndoRedo/live text refresh, protected numeric-only; native2, 6/6 PDF pixel0 @300DPI. Controlled Windows 600p 3cycles median navigation40.3ms/first actual thumbnail97.3ms, max5 preview/current4; not guaranteed.
- Clinical intentional hidden native markers: T/TB30 occasional spurious size warning224→0, unrelated warnings retained; corrupt generic ellipse/nonblank WISC still warnings. 30p 261,100,440 RGB positions pixel0 and source exact, native6098 fields exact. Known inherited opened-original T45/46/49/50/51/52/53/54/55 manual and automatic folio overlap remains F8 warning (original preserved); in a user copy disable automatic folio or remove duplicate manual folio, then preview. The .43 known full-page insert placeholder correction is distinct from opening canonical original.
- CtrlShiftEnter actual explicit paragraph on supported ordinary packed stories, source/old prefix/follower intentional gap exact. Actual3→4p, 23p, pending input, Escape/UndoRedo, reopen/growth6p, strict native4/4 and portable56p86,299 ordered nonspace chars exact. Unsupported nonuniform/protected/foreign/discontinuous 9 guarded.
- 115 acceptance matrix: **80 verified / 33 verified_limited / 2 partial**. Physical Korean IME X05 and actual60fps/worst full downstream latency X29 remain partial; Mac physical, physical paper, OS-specific and unsupported compound scenarios require separate proof. No blanket all-features/full native parity claim. [Detailed matrix](functional-spec-web-115.csv).

Independent Linux final exact sealed996 source files, SHA1,022 canonical bank, ordinary chart42, X22 540/540, rich12 native raster0; baseline10p, historical invalid source400/repaired4420 exact, workbook60p, preflight/restore pass. Actual slash3,347 rAF stable bounding boxes + nine selections; page rail600 maximum five preview images and protected source exact / reorder-edit history operations; hidden clinical F8 30+4 controls and all30p261,100,440 RGB pixel positions identical; independent explicit paragraph normal/long/growth/pending/gap exact. Windows staged actual10p smoke and repaired3p4420 exact. Remaining acceptance35 = 33 limited + 2 partial; no physical IME/display/print or worst full downstream latency claim. Final convergence release; no automatic canonical form corrections.

## 이전 안정판 / Previous stable review (R0.4.55)

**Web R0.4.55** — [immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.55). Canonical GYO950/assets72 SHA1,022, native128, special14/counsel11/clinical22, refined32 unchanged. No automatic conversion of original template or GYO.

- 임상 WISC T53/T54/TB53/TB54 과다 셀 문구의 실제 PDF 잘림 방지: 실제 측정 영역을 넘는 입력은 행/필드 경고 및 초과 차단, 자동 축소/기하 변경 없음. 합성 232 valid fields, valid prior PDF34,813,392 RGB pixels0 at300DPI, source/history/reopen exact. 과거 잘린 원고는 원형 보존, export/API400, 짧게 정리한 뒤 성공. Native original untouched.
- 일반 고정 본문 write/free 172/82/33mm, explicit LF, Korean/Latin 1–4줄: 실제 18 PDF pages 300DPI pixel0, source/glyph plans exact, GYO_SIZED h34 유지, 13pt fit/20pt collision block. Caret/Escape.
- ReportList73 주요 특징 우클릭, 전용 근거 추가/삭제, selected-row 뒤 추가, 키보드 Arrow/Enter/ShiftF10, 새 셀의 실제 focus, title disabled, 보호/공간 guard 및 UndoRedo/reopen, native strict3 documents 18 fields, PDF2.
- 실제 23p 중간 story 30회 first rAF controlled Windows p50/p95 6.8/15.1ms, source/caret exact; prior .54 commands7 exact, queued CtrlS / simulated CDP IME exact; threshold8, native6 and portable138p216,745 chars exact. Imported shifted prefix retained and forged clipping guard400, nonuniform synchronous23p exact. Physical IME, monitor, paper, whole suffix calculation are not measured speed guarantees.
- 기능 점검표115: 80 verified / 33 verified_limited / 2 partial; no claim native desktop/Mac physical input/output parity. [Acceptance matrix](functional-spec-web-115.csv).
  
Independent Linux exact final: medium30 source/caret/model bytes exact, first rAF p50/p95 8.1/14.4ms (tested configuration; not a speed guarantee), seven user commands baseline SHA exact and queued Save/simulated composition pass; write/free nine cases each 300DPI identical, WISC232 + preflight8, contextual report editing, baseline10p/historic 400 / repaired 4420 exact/workbook60p/chart42/restore7, X22 540/540 and rich12 exact all pass. Windows staged smoke verified before publication.

## 이전 안정판 / Previous stable review (R0.4.54)

**Web R0.4.54** · [immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.54). 원본 GYO950/자산72 SHA1,022, native128, 특수14·상담11·임상 교정22, 별도 개선본32 유지. 원본 사용자 문서 자동 변경 없음.
- 자동 복구 원고 보호: 기존 stale/corrupt pending shape가 복구 오류에도 현재 문서를 바꾸던 실제 P1 수정. 6 malformed/stale record 비활성+명시적 삭제, 현재 name/hash/history 정확. 다른 실제 탭 lock 사본 목록 제외 및 stale list 뒤 lock 획득 시 복구·삭제 거부. 유효 최신 pending 일반/주석 story 실제 복구/저장 native strict2, 주석 metadata/geometry exact. Explicit decline source exact.
- 왼쪽 탐색: native 목차 rail과 쪽/블록 세 탭. 실제 mouse/Arrow/Enter 및 명령28062 쓰기→목차/자유→쪽, 보호 교사 문서는 숫자 쪽만 보여줌, source/hash exact. 실제 property13pt/1.8/history, native table apply/edit/cancel/history/reopen/PDF4p, JS0.
- 보고서71/73/74/75/76/77 ×3폭18 실제: 내측 invalid overflow여도 outer Apply 활성, 77 late-rAF focus 가로채기 실제 오류 수정. invalid disabled, cancel/source/valid/history/reopen/native18p269 records exact0 & PDF.
- Uniform styled sole story role1 implicit/4/5 실제90 key source/caret exact. Windows first rAF p50/p95 4.2/14.3,7.6/16.1,6.3/15.4ms, indicator0/30 각각; rapid/UndoRedo/paste50p caret56/217 scroll0; 실제 interrupted recovery caret6773 exact, native strict5/PDF232p211,656 nonspace ordered exact. 14 foreign/malformed/protected guards 유지. Notes/refs/rich/linked/foreign 구조 미확장. 전면 reflow 및 물리60fps 보장 아님.
- 차트 대표 K01/28/33/34/42 실제 invalid/cancel/data/흑백/크기/선/direction/history/reopen/PDF, 실제 방향9. 원본 차트 source 및 engine SHA 유지.
- 115개 엄격 수용 기준79 verified /34 verified_limited /2 partial ([matrix](functional-spec-web-115.csv)); 구현률이 아닙니다. 물리 macOS·모니터/IME 후보창/용지 출력, worst full reflow 별도. X05/X29 partial 유지. .55 추가 후보는 미포함.

Independent Linux final: normalized actual .53 source → .54 role1/4/5 all three GYO byte exact. Separately importing the original Windows synthetic source retains its prior prefix intentionally (rather than recalculating upstream geometry as earlier .53 did); all 264 actual PDF pages have exact ordered source text, and prior 66 pages / 574,420,968 RGB pixel positions at 300 DPI are identical. This is not a claim that all imported raw .53/.54 geometry or bytes are identical. X22 540/540, rich12 native same-engine pixels0, recovery/outline/report18 and baseline gates pass. Windows staged smoke verified before release. No physical device/print trial.

## 이전 버전 / Previous stable review (R0.4.53)

**Web R0.4.53** · [immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.53). 원본 GYO950/자산72 SHA1,022, native128, 특수14·상담11·임상 교정22 유지. 별도 개선본32(이전31+신규1).
- 대형문서 첫 입력 반응: 순수 일반 단일 story의 실제 첫 paint 이후 cooperative private reflow, atomic 최신 commit, 이전 화면 유지. 실제 입력90/8 workflow와 interrupted recovery, queued Save/history/rapid input/IME/scroll/navigation/Escape/cross-page selection, source/caret exact. Windows 81p first visible rAF p50/p95 11.3/15.2ms, delayed indicator1/30, rare ack11.1ms, rapid1.61–19.93ms; 전체 commit6.55s. Full source3 hash identical,243p prior native/PDF exact 및 final source SHA exact. 물리60fps나 전체 reflow 단축 보장하지 않음.
- 전체 검수: 자동 쪽 번호와 글/이미지/채움 충돌 누락 수정, 공통 PDF projection의 머리말/꼬리말/각주/미주/TOC/참조 read-only 검사. 실제 lowPPI101.6 mixed, valid refs/notes/bands, TOC4 headings, manual folio no false positive. 실제6 UI/source Cancel exact, PDF1+1+3+5p, invalid broken refs/footer HTTP400, native strict4/4.
- 선택적 개선본177: 원본 이미지 위 번호5 anchor 조정, 동일 원본 이미지 SHA, 실제 preview/append/save/reopen/PDF4p 독립 후보 pixel0, 원본3쪽 pixel0, 변경 번호 strip만. 기존 사용자 문서 자동 변경 없음.
- 가계도 native actual workflow10/10, standard/simple 대표12 states, catalogue 관계/기호/건강77/77 source/native exact, native GED exports2. 임상30 원본 full cell2796 (eligible2208), native 5915 field records exact 및 실제 시각 검사.
- R0.4.52 미공개, .52.1의 deterministic 선택형 Typst source-only metrics와 일반 PDF 경로 유지. 115개 엄격 수용 기준78 verified / 35 verified_limited /2 partial ([matrix](functional-spec-web-115.csv)). 구현률이 아닙니다. 실제 macOS·물리 모니터/IME 후보창/용지 출력 별도.

Independent Linux final gate passed on exact 989-member source: normal90 actual inputs and three document source bytes exact, 8 atomic workflows and interrupted recovery restored caret337, actual first visible 81p p50/p95 10.7/18.4ms under concurrent load (full wall19.487s, indicator17 transitions; no speed guarantee or physical monitor claim), actual B14 six workflows, valid PDF/invalid guards, standard/simple advanced genograms, seat177 and X22 540/540, deterministic rich12 and prior baseline/role/clip safety. Windows public staged baseline4/10p and historic clip400/repaired3p4,420/source exact. Earlier .52.1 engine and optional Typst source preserved.

## 이전 버전 / Previous stable review (R0.4.52.1)

**Web R0.4.52.1** · [immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.52.1). 원본 GYO950/자산72 SHA1,022, native128, 특수14·상담11·임상 교정22 유지. 별도 개선본31(이전28+신규3).
- **선택형 편집 가능한 Typst 원고:** native 차트42×색/흑백84 실제 원고 ZIP 컴파일. 원본 .social 자료 정확 보존, 전체84 텍스트 exact·PDF raster 이미지0, 5,106 editable Typst 벡터/텍스트 primitives, 실제 PDF3,404 vector objects. 휴대용 글꼴 원본 native70/84 300DPI pixel0; K14–19 총12건 이전 의도된 축/외곽선 수정, K36 색/흑백2건은 Windows native Gulim의 ∝ 대비 Typst 기본 대체글꼴 차이. 명시적 시스템 글꼴 선택과 로컬 Gulim 확인 후 actual 두 건 native pixel0; 독점 글꼴 파일 복사 없음, 기본 휴대용 유지. 설치 글꼴 없으면 차단/휴대용 안내. 일반 PDF 경로와 별도.
- R0.4.52 공개 보류 및 교체: Linux 독립 검수에서 rich6p 중 page2의 70,854px 차이가 발견됨. Canvas 긴 두 run +13씩, 총16962/frame16958, native16936. 기존 번들의 OFL cmap/hmtx 결정적 normal-tracking grouped advance16956로 교정. 새 글꼴/독점 폰트 미포함, 지원하지 않는 복합 문자 shaping은 기존 측정 fallback과 안내 유지. 실제 Windows 원본6p + 별도 33/52/75/98/125/172mm sweep6p 총12/12 native pixel0, 36 상자, 실제 styled edit recompile, OTF mappings57,344 검수(50,364 eligible exact / 6,980 fallback). 일반 화면/PDF와 보호 역할 경로 변경 없음.
- Rich6p 18개 서식 상자 원본 native pixel0, 실제 서식 텍스트 수정 재컴파일16pt/color exact; native guided26/7p 수식 pixel0, 22식6p 편집 후 재컴파일. 실제 브라우저 ZIP 다운로드, 잘못된 옵션/보호시험지400 유지. 미지원 복합 구조 무리하게 변환하지 않음.
- 쪽 찾기: 전체 제목 줄바꿈과 키보드 ArrowUp/Down/Home/End/Enter, 1600/1024/390 실제 검색/이동/취소/오류·결과 없음, 불필요한 맞춤법 버튼 제거, overflow0, 원본 bytes exact.
- 보고서72 preview: GYO_TEXT2 marker 실제 SVG tspan bbox 색/alpha57 exact, PDF3p 26,110,044 pixels0 @300DPI. 1024/1280 footer 겹침 교정, 1600 포함 실제 마지막 field/reset/scroll·preview 안정.
- 별도 도해 개선본3, 원본 선택/삽입 유지, 실제 UI/reopen/PDF4p씩12p 독립 후보 pixel0, native strict3, 원본 arrow crop 외 차이 없음.
- 115개 엄격 수용 기준77 verified / 36 verified_limited / 2 partial ([matrix](functional-spec-web-115.csv)). 구현률이 아닙니다. 대형 cooperative reflow 별도 검수 중. 물리 macOS·모니터/IME 후보창/용지 출력과 일반 PDF·선택 원고 경로 구분.

Independent Linux final gate passed on exact 985-member source: rich original6 + additional width sweep6 =12 actual native pages at 300dpi pixel0 and text exact, formatted text edit/recompile; K01 and native formula26/7p pixel0, K36 local font unavailable explicitly denied and default portable actual UI, invalid/protected400 both options. The exact rebuilt Linux chart84 results equal the Windows chart84 results recorded above, all ordinary42 chart render log/status byte identical .51. Baseline10, historic clip400/repaired4,420 chars, workbook60, chart42, preflight and restore, X22 540/540. Windows staged actual baseline10p + repaired3p4,420 + rich12p native pixels0/edited recompile passed.
- Existing project-owned Windows chart_cli.exe refreshed from exact source; provenance SHA256 engine/chart_cli.cpp 4515ddd1a54ec6155e38175dbc2f73eb3e1f1c05849c6496b2582716efd4b983, engine/chart_lower_portable.hpp ad9a8ca071f59c28609614f744dc927d6d730e61caca9beeeaca42e0fa32855a, bin/chart_cli.exe 670a0778bb42e827cf34379bd65d296d80981f8a9c9440fd0d9d8d7820cc5769. Windows build MSVC /std:c++17 /utf-8 /EHsc /O1 /MT /bigobj; Linux builds from source with normal build_engine.sh. This is the project's own engine binary at its existing path, not a third-party runtime distribution. The .52 candidate was never tagged or published.

## 이전 버전 / Previous stable review (R0.4.51)

**Web R0.4.51** · [immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.51). 원본 GYO950/자산72 SHA1,022, native128, 특수14·상담11·임상 교정22 보존. 이전 별도 선택적 개선 서식23에 화살표 개선5를 추가하여28개.
- 쪽 찾기: 원본 native 제목 발췌(최대 글꼴)+페이지 검색, 실제 선택 페이지 미리보기·이동. 1600/1024/390에서 제목/번호/잘못된 입력, 이동7 및 Escape 취소9→7, 원본 저장 exact. 동일10쪽 반복 PDF30p 300DPI pixel0.
- 각주·미주: 직접 적용/다른 주 이동시 미확정 문장 조용히 손실되던 문제 수정. 유효 draft 적용, 빈 주 차단, 재조판 명시적 확인, Cancel 원본 exact, 종류/삭제/추가/history/reopen, 실제 PDF3+3+3p. Native strict6/6 18필드 및 index/body exact.
- 도해 custom marker: V11 native 967로 추가한 label 포함22개를 명시적 경고 후 분리; 해당 label만 삭제, stroke, 재그룹95% resize, history/reopen/PDF. Native strict6, 실제17 상태 source byte exact. 보호 혼합/이미지/다른 페이지/태그 가드 유지.
- 작성자 프로필72: 105/172/245mm 실제 작성자 스타일, 열 stop17→20%, reset/default와 invalid/Cancel/history/reopen/PDF. Native strict121 record, 수치0/indexed metadata exact, FONT/TYPO/KWORD/CELL/TEXT와 SIZED 보존; native compose max1.42e−14mm.
- 원본과 별도 선택적 화살표 개선5(062/157/065/163/190), 실제 UI/source/preview/reopen, PDF5×4p, 독립 후보 대비20p 300DPI pixel0, native strict5. 이전 원본/개선본 변경 없음.
- 115개 엄격 수용 기준 77 verified / 35 verified_limited / 3 partial ([matrix](functional-spec-web-115.csv)). 구현률이 아닙니다. 대형 cooperative reflow 및 선택형 Typst rich/chart 원고는 별도 검수 중, 이 버전에 미포함. 물리 macOS·모니터/IME 후보창/용지 출력은 별도.

Independent Linux final gate passed on exact 975-member source: X22 540/540, actual note direct/switch/blank/Cancel/reflow, page search 3 viewports and 30 repeated PDF pages pixel0, native score metadata at 3 widths, actual V custom edit, optional arrow5 derivatives20 pages, baseline/role policy/clip regression checks passed. Windows staged smoke4/10 pages and legacy unsafe400 / repaired3 pages4,420 chars exact. The optional Typst chart/rich source prototype remains a separate next candidate; no claim these are included in R0.4.51.

## 이전 버전 / Previous stable review (R0.4.50)

**Web R0.4.50** · [immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.50). 원본 GYO950/자산72 SHA1,022, native128, 특수14·상담11·임상 교정22 유지. 기존 원본에서 분리한 선택적 개선 서식23을 추가합니다.
- 시각화 원본 연결 해제: V01/05/08/13/20/28 참조형 개체를 명시적 동의 후 자유편집. 실제 경고/취소/수정/재그룹/이력/저장재열기/PDF, 원본 도형·폰트·이미지 바이너리 유지. V13-live 투명 경로 클릭 판정 교정. 실제 최종7 GYO SHA exact, native strict7; 원본 모델27 검사는 별도.
- 보고서72: 105/125/172/245/259mm ×4모드 실제20 UI, native strict856 records 및 독립 native compose 필드 exact0. 수치·작성자·invalid/Cancel/history/reopen/PDF, no-op Apply3 exact, 1024/1280/1600 닫힘·열림 6상태 확인.
- 개선 서식23: placeholder11+화살표12. 원본과 개선본 개별 선택, 해당 원본/개선 SHA의 별도 manifest. 실제 각 preview/insert/save/reopen/PDF4p, native source 검수. 기존 문서 자동 변경 없음.
- 대형 문서 실제 23/44/81쪽에서 각각30개 입력, 총90. Source/caret/visibility oracle과 일치, 실제148p PDF199,832 nonspace 문자 순서 exact, native strict3. Windows isolated 최악4.186s, 동시 작업 final worst7.695s, p50/p95 119/259ms. 모든 대형 재조판 지연 완전 해결 주장하지 않음.
- 115개 엄격 수용 기준 75 verified / 37 verified_limited / 3 partial ([matrix](functional-spec-web-115.csv)). 구현률이 아닙니다. F06 추가 차트/rich 선택형 원고와 X35 다양한 구조, 전구역 worst-case reflow 계속 검수. 물리 macOS, 모니터/IME 후보창/용지 출력 별도.

Independent Linux final gate passed on exact 967-member source: 23 optional refined derivatives, original/variant output92 pages; actual V7 free editing, clinical20+no-op3+viewport6, 540/540 initial line plans, 90 keyboard edits compared to same-platform .49 GYO byte exact on all three documents and source/caret exact (styled prefix shift inherited unchanged, visibility true). Baseline smoke10 pages, clip guard and repaired4,420 chars, workbook60 pages, chart42, preflight and restore7. Optional native-formula Typst proof7 pages pixel0. Windows staged smoke4/10 pages and repair3/4,420 exact. Loaded Linux timing is uncontrolled, not a speed guarantee.

## 이전 버전 / Previous stable review (R0.4.49)

**Web R0.4.49** · [immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.49). 원본 GYO950/자산72 SHA1,022, native128, 특수14·상담11·임상 교정22 유지. 사용자 문서와 기존 버전은 자동 변경하지 않습니다.
- 복합 구역: 실제 전폭+2단+3단, 비율/gutter 수정; 고정 표22개+JPEG, 본문 A/B/C/D 유지. A6 슬롯 다음 쪽까지, B/C 각각2 슬롯. 이탈/겹침0, 실제 2쪽 PDF, native strict5, 18 필드 및 원본 text/data exact, UndoRedo/reopen.
- 고정 그룹 한글 조판: archive256 explicit LF 및 Linux 275의 실제 폭 차이 최소 수정. 6 원본 대상 Windows/Linux 행·source exact, 기존 24쪽 LF 및 20 PDF71쪽 pixel0 대조, S02 전체 문자 유지.
- Rich 초기 좌표: 실제 DOM baseline과 DPR cache key로 .47/.48 Linux 상속180개 mismatch 교정. 실제 540 비교/원본 유지. 물리 모니터/독립 glyph cluster는 별도.
- 보고서77: 21 role 입력과 98/125/172mm 실제 편집/재조판, 오류/취소/history/save/reopen/PDF, native63 strict exact; 독립 native fit max .006501mm.
- 편집 중 Ctrl/Meta+S: 일반/rich/선택적 행 active editor에서 저장, 실제 Korean CDP 조합 중 차단 및 완료 후 저장, repeat 중복 방지, modal Cancel, free/fixed MetaS, snapshot 정확. 실제 최종9 GYO SHA exact.
- 선택형 Typst 원고: 실제 S02 52자 단일 행 source; native kind9/930 검증, 22개 수식6쪽 실제 컴파일 및 결과 수식 편집 후 재컴파일, 원본 native guided26/7쪽 @300DPI pixel0, 보호시험지400, 일반3쪽 source 변화 없음. 일반 PDF 출력과 별도; 차트 및 복합 rich 원고는 추가 검수 중.
- 115개 엄격 수용 기준 75 verified / 36 verified_limited / 4 partial ([matrix](functional-spec-web-115.csv)). 기능 구현률이 아닙니다. 실제 macOS·물리 모니터/IME 후보창/용지 출력은 별도.

Independent Linux final gate passed on exact sealed 939-member source. All corrected scopes documented above were exercised on Linux and Windows. Actual Linux source-export checks include editable equation recompilation, native guided26/7-page pixel0 at 300dpi, complete S02 single line, protected exam denial. Windows staged smoke: 4 PDFs10 pages, older clipped input HTTP400, repaired 3 pages with all4,420 nonspace characters; source exact. Prior .48 platform-specific limitations and measured baseline remain recorded below; .49 fixes only the proven inherited rich and six fixed-text samples. No physical hardware claim.

## 이전 버전 / Previous stable review (R0.4.48)

**Web R0.4.48** · [immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.48). 원본 GYO950/자산72 SHA1,022, native128, 특수14·상담11·임상 교정22 보존.
- 쓰기 삽입점: 본문 위/사이/아래에서 native midpoint 규칙, 빈 쪽 임시 본문 Escape 원본 복구, 독립 개체 불변, 꽉 찬 쪽에서 숨은 새 쪽 추가 없음. 실제 UI/source/history/PDF와 native 3개 검증.
- 수식: STIX glyph 실제 metrics, 191 symbol 쌍/26 guided 예제23쪽, 5 zoom 2,290 glyph 계획 exact, 최소 ink gap .14365mm. 종전 ∞2 겹침 수정.
- 고정 그룹 한글 줄배치: archive232/244/247/257/275 다섯 실제 screen/print 공통 행 exact, 네이티브 행 내용·GYO exact. S02 이전 실제6 output exact, 12 대조48p 300DPI pixel0. 개행 포함256 조판은 추가 검증 중.
- 시험지: 일반 prefix 직접 편집, 역할 보호, 이웃/overflow/Cancel/History 실제 확인. 모호 legacy18 ×21 API 경로378 모두400, PDF 없음.
- 대형 문서: Windows 실제120/600p, 600p 이동 p50/p95 147/280ms, 편집169/267ms, Undo83/200ms; chart42 warm0 요청. 81p 중간 입력93/309ms, 부하 조건 최악7.56s 남아 있음. 실제 강제 종료 child7 정리. 물리 장비 측정 별도.
- 초기 화면: chart/emoji 실제 로컬 글꼴 선로딩, 540 실제 계획 37,170 포인트 최대 .00119pt, 원본 exact. 동일 실험 환경 시작 비용 약249ms 증가(948→1197ms); 별도 최종 cold 중앙414ms. 초기화 상태30+native4, 글꼴 조건4 실제 재검증.
- 379명령×4컨텍스트 실제 메뉴, nested40 actual selection/save/reopen/history/native, 실제 Web40 PDF, 일반24 native text exact. 벡터 차트84의 8,873 native vector paths, raster0/offpage0; RGBA600 alpha와 raster300/600 확인.
- 1268/1268 실제 UI no-op 원본 GYO exact, 115개 엄격 수용 기준 75 verified / 35 verified_limited / 5 partial ([matrix](functional-spec-web-115.csv)). 구현률이 아닙니다. 실제 macOS/물리 모니터·IME·60fps/인쇄는 별도.

**Independent Linux 검증:** 봉인본937 및 원본 bank1,022 SHA, 기본4 PDF10쪽, 기존 잘못 배치된 원고 HTTP400/명시적 복구3쪽 4,420자 정확, 워크북60쪽, 차트42, 출력 전 검사3쪽, 복원7을 통과했습니다. 실제 120/600쪽 문서의 수정을 반복해 출력한 총720쪽, 6,266,410,560 pixels @300DPI에서 차이0 및 전체 텍스트 exact. 시험지 prefix 및 legacy378 차단 검증. Windows 공개 staging에서도 4 PDF10쪽 및 복구3쪽4,420자 exact 통과.
- **플랫폼별 남은 조판:** Windows의 초기 화면 540/540 속성·계획 exact. Linux에서 명시적 Noto font-map을 사용한 540개 실제 행 조건 중 360개 속성 exact(.47은357개); 기존 rich high-DPR 180개 localMax .75pt 오차는 동일하며 .48에서 새로 발생한 오차가 아닙니다. Cold chart 3건은 교정되었습니다. Windows의 native 한글5건 모두 수정, Linux 4/5; 275의 이전 분할은 그대로(4쪽 pixel exact, 원문 전체 유지). 256의 명시적 줄바꿈은 별도 개선 중. .49 후보의 실제 교정 증거는 .48 공개 코드에 포함되지 않습니다.
- 선택형 Typst 원고는 제한된 일반 문장·기본 도형·사진이며, 추가 수식·차트 구조 지원과 고정 문장 원고 내보내기는 이후 별도 작업입니다.

## 이전 버전 / Previous stable review (R0.4.47)

**Web R0.4.47** · [immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.47). 원본 GYO950/자산72(1,022 SHA 유지), native128, special14, 상담11, 임상 원본·교정본 각22. 기존 R54.5 및 사용자 원본 문서는 자동 변경하지 않습니다.
- **시험지:** 일반 문서 prefix에 긴 Q41/Q45 문항, 1·2단 기존 문서 보존, 문제/정답/해설 global0/1/2×local0/1/2, 교사 prefix 표시/숨김 및 4 역할 PDF·해설 쪽번호. Native source strict와29개 비정상·보호 경로 차단. 순수 Q41 재검증, 학생/교사/정답 이전 픽셀 동일. 시험지 내부 교사 전용 쪽 보호.
- **수식:** 원본 native parser 대조82,468 입력 수용/오류/Typst 출력 불일치0; BMP65,536 변수 문자 집합 비교, guided Greek 대·변형. 실제26 수식7p native/PDF. 무한대 글리프 시각 폭 보정은 .48 별도 범위.
- **편집 기록:** 실제 문단/개체/표/시험지/마법사 각10회, 50 Undo+50 Redo 모든 중간 GYO exact; 재열기와 복원PDF8p 69,626,784 pixels0 @300DPI, native10. 콜아웃 7preset×3형21 실제 입력·수정·invalid·Cancel/UndoRedo·재열기/native21, stroke 기본값 정규화 외 geometry/source/meta exact 및 PDF 내용 텍스트 동일.
- **예제/서식:** 원본 SHA+ID+기존 이름 일치한 추가11 표시명 교정, 검색/preview/취소, 누적46. 전체323 actual 예제 GUI·원본/native 및 Web 4p씩 PDF·개별 시각 검수, worksheet61 실제 수정/native/Web PDF. 원본 유산 디자인 자체와 기능 결함 구분/자동 변경 없음. H3/H4/글머리/자동 번호 preview390/1440 및 slash/전체명령16 actual.
- **PDF 미리보기:** 혼합 방향10쪽 선택1–4 탐색/확대·저장4p 34,813,392 pixels0, 범위2–3 재실행·Cancel/source exact. 물리 출력 별도.
- **S02 누락 교정:** archive224 원본52문자 중 ‘할까?’ PDF 누락. Native idx−1 단일 고정 행의 실제 글꼴 폭이 물리 frame보다 클 때만 원본 native와 같은 수평 맞춤; 원본 GYO/14pt/172.2mm frame/행 위치 보존. actual direct/append×auto/keep/adaptive6 전체 문자열, 대표14 자료56페이지 기존 PDF pixel0, 해당 문장46,528 픽셀 교정, 기존3페이지 unchanged.
- 1268/1268 no-op browser 및 parser GYO exact 유지. 115개 기준: 71 verified / 31 verified_limited / 13 partial ([matrix](functional-spec-web-115.csv)). 실제 Mac/물리 모니터·IME/60fps/종이 인쇄 및 모든 복합 조판 검증 완료를 주장하지 않습니다.

**Independent Linux final gate:** exact934 source entries and canonical1,022 hashes. Core smoke10p, clip3p historic400/repaired4,420, workbook60p, chart42, preflight3p, restore7. S02 direct3+append3 full native character/source SHA exact, three actual screen modes single row and same physical baseline origin [53.859375,130.4375]pt as PDF (delta0/0; native ink endpoint comparison remains separate), unchanged save. Archive alias46, preview16 and Cancel actual; formula26 actual7p; mixed exam five outputs and 3×3 role matrix, all29 guards; 50 edits +50 Undo +50 Redo across five categories each intermediate exact, restored8p raster exact and reopen. Windows staging smoke10p and clipping3p exact. No physical paper.

## 이전 버전 / Previous stable review (R0.4.46)

**Web R0.4.46** · [immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.46). 원본 GYO950/자산72(1,022 SHA 유지), native128, special14, 상담11, 임상 원본·교정본 각22. 기존 R54.5와 사용자 원본 문서를 변경하지 않습니다.
- **시작 화면:** feature/chart 503·빈 데이터·느린 정상·누락 글꼴, 실제 5 DPR ×30조건. 실패 시 편집기 부분 화면을 노출하지 않고 한국어 재시도, 성공 시 전체 편집기. Windows native/portable/unavailable 구분 추가4조건, 물리 모니터가 아닌 브라우저 에뮬레이션.
- **본문 연속 선택:** 실제3쪽 6,529자 및 비균등 혼합2단의 페이지 경계 선택/잘라내기/붙여넣기/삭제/Enter/Backspace/UndoRedo·저장/재열기/PDF, native12. 혼합 이미지·독립 story는 보호합니다.
- **리스트·스타일:** Ctrl+A/부분 마우스 교체 시 자동 번호·글머리 보존; 실제 H1–4/제목+내용796–799/목록/체크/구분선19개, native6. 상위 머리말·꼬리말 개별 쪽 조회/예외/해제 및 토큰/no-op/invalid97/Cancel. 4쪽 공통/개별/해제 각3 PDF text 정확. 제목3과 본문2→3쪽 12pt/1.7 reflow native/PDF 원문 정확.
- **가계도:** 결혼 등 사건 날짜 직접 적용과 선택 변경 유지, 윤년/중복/invalid 차단, 로컬 history100. 실제 건강/구분·8 union 편집, 정식·간편·혼합세대, native 원본 및 PDF 검사.
- **장문 중간 입력:** 23쪽 p50/p95 131.5/255.7ms, 81쪽117.4/319.7ms (이전1,543/4,454 및28,178/34,557ms). 실제60회 첫 문장/커서 안정 및104쪽 전체 조판 원문. 모든 후속 페이지 재조판 최악8.25초 남아 완전 응답성으로 판정하지 않습니다.
- **원본·서식:** archive323 actual GUI/source/native, worksheet61 실제 편집/native; 대표 Web PDF 및 추가 전수 검수 지속. 이전 브라우저 1268/1268 no-op exact 유지. 글로벌 설정 독립2문서 실제 보존 및 browser DPI15 화면.
- 115개 기준: 68 verified / 29 verified_limited / 18 partial ([matrix](functional-spec-web-115.csv)). 실제 Mac/물리 모니터/IME/종이 인쇄 및 모든 복합 문서 조판을 완료했다고 주장하지 않습니다.

**Independent Linux final gate:** exact932 seal, 1,022 canonical bank hashes; core smoke10p, historic400/repaired3p4,420, workbook60p, chart42, preflight3p, restore7. Actual startup30/30 (5 DPR×6 conditions), list Ctrl+A/partial/keys and 1p19 elements/PDF, 3p plain/4p unequal-grid cross-selection/clipboard/history/PDF. Clinical health7/union9/mixed10/reproductive13 actual PDF and history; B11 master/local inheritance/invalid/title/body/bound story source+PDF+history; middle60 source exact, Enter/Backspace/table90. Windows staged smoke10p/clip3p PASS. Concurrent Linux p50/p95 190.8/461.4ms and276.5/705.7ms (distinct from controlled Windows measurements above); full downstream reflow can still take 8.25s. No physical paper.

## 이전 버전 / Previous stable review (R0.4.45)

**Web R0.4.45** · [immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.45). 원본 GYO950/자산72(1,022 SHA 유지), native128, special14, 상담11, 임상 원본/교정본 각22. 기존 R54.5 및 사용자 원본 파일은 자동 변경하지 않습니다.
- **장문 입력:** 23쪽/81쪽 실제 각각30회, p50/p95 111.5/155ms 및45.1/102.5ms (이전 1,179/3,467ms 및27,174/30,538ms). 전체104쪽 조판·원문·PDF 비교/native strict2, 첫 화면·커서60회, 실제 경계 Enter/붙여넣기/Backspace/UndoRedo. 단일 일반 연속 본문만 최적화, 복합 구조는 기존 방식 유지. 물리60fps 판정이 아닙니다.
- **연결 그림:** 1·2단 간격0–30mm,31 차단; 교체·리사이즈·300ppi 후 간격 유지, 후속 본문 자동 배치, 원래 공유 이미지 SHA·Cancel/UndoRedo/재열기/PDF/native12 정확. 주석·복합 문서 보호.
- **가계도:** 명시적 편집 가능한 가계도 원본/그림만 삽입 구분. 그림만 저장 시 숨긴 개인정보/GYO_GENOGRAM 원본 메타데이터 제거, 타 이미지·문서 유지. 실제5 native/PDF, 취소·Undo/Redo·재열기, PDF 개인정보 제외. 그림 자체에 표시한 정보는 그대로 유지합니다.
- **예제 보관함:** 원본 ID·SHA 일치한 실제35개 잘린 표시명 복원. 검색/미리보기/취소35/35, 원본 바이트 보존. 전체323 삽입/worksheet61은 추가 검수 범위입니다.
- **원본 보호:** 1268/1268 actual 브라우저 import→download save 및 직접 parse/serialize SHA 완전 일치. 33개 native metadata key 허용; 불명 key가 가진 원본은 열기/원본 저장 가능, 편집·PDF 내보내기는 명시적 차단. 기존 시험지 역할 보호 유지. .44에서 확인한 silent unknown-metadata export 제한 교정.
- 115개 기준: 65 verified / 26 verified_limited / 24 partial ([matrix](functional-spec-web-115.csv)). 모든 조합, actual Mac, 물리 모니터/IME/종이 인쇄 완전 검증을 주장하지 않습니다.

**Independent Linux final gate:** exact930 source seal and 1,022 canonical hashes, native128/special14/counsel11/clinical22. Baseline10p, historic400/repaired3p4,420 exact, workbook60p, chart42, preflight3p and restore7. Unknown metadata23 endpoint requests blocked400; actual readonly source save exact and valid recovery; parser corpus1268/1268 exact. Genogram mandatory raster/edit mode and mixed2p/history/privacy/crowded guard, linked gap3 actual, archive alias35/35; tail60 typing first line/scroll/source/geometry and Enter/paste24p/Backspace/History. Windows staged smoke10p and protected clip400/repaired3p4,420 exact. Above latency comparison is controlled Windows measurement, not physical display FPS; concurrent Linux p50 198.9/79.8ms and p95 1,025.2/428.8ms. No physical paper.

## 이전 버전 / Previous stable review (R0.4.44)

**Web R0.4.44** · [immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.44). 원본 GYO950/자산72(1,022 SHA 유지), native128, special14, 상담11, 임상 원본/교정본 각22. 기존 R54.5와 사용자 문서를 수정하지 않습니다.
- **연속선 V30:** 원본 태그2–5, 수치/drag/equal과 양 끝10/90, palette15, invalid decimal/빈 label/최소간격 차단, 원본5 reset/Cancel/UndoRedo·재열기/PDF. Native12 geometry0·source/PDF text exact, 82mm 포함.
- **고급 문서 갤러리:** 기존 note/ref/design/master/footer/indexed records 안전 보존, source132×2=264 model, 실제 UI18/native18/PDF18, integrated6 exact. 기존 첫3쪽108 native/Web 300DPI pixels0. 미주/보호 S08/겹치는 inherited footer/미확인 속성 안전 차단.
- **페이지 연속 구조:** native 그룹 4쪽 표103, 11쪽 대화120턴 부분 reorder/duplicate/delete 차단, Cancel source exact. 전체 대화11쪽은 독립 쪽 앞뒤 이동 가능, PDF12쪽/source/native255 records. 일반 새 쪽5 및 Undo/Redo 유지.
- **글꼴:** Windows 실제434 글꼴 검색·preview, source-specific cmap으로 실제 원고 fallback 안내. Arial 한글10·기호1/6·emoji1, Malgun emoji만 경고, Malgun+Type3 출력 확인. headless local font access 불확실 시 설치0 대신 확인 불가. 기존 원문/Cancel/history/reopen 유지.
- **연결 이미지:** actual 크기100×50/300ppi35.56×17.78mm, sized flag와 후속 본문 성장·페이지 이동, 가로→세로 교체·2단 공유 이미지 중 하나만 변경, 다른 원본 SHA 유지. 현재9 native strict 및 UndoRedo/재열기/PDF.
- **추가:** 기존 상담 장면11 교체 native/PDF, 한글 연속 본문 3쪽×2 폭(170/75mm) 자동 페이지·Backspace/newline source/native6. 프로젝트 모든 GYO1268/1268 exact no-op source serialization, 실제 browser file open/save는 봉인 시980/980 exact(1268 중, 미완료 카운트 별도).
- **알려진 제한:** 지원 불명 synthetic metadata를 가진 GYO no-op 저장은 보존하나, 일반 PDF가 조용히 해당 필드를 무시하는 문제 X34 확인. 기존 .43 이전부터 있었으며 .45에서 명시적인 보호 경로 검증 중. 완전 호환 주장 아님.
- 115개 기준: 63 verified / 26 verified_limited / 26 partial ([matrix](functional-spec-web-115.csv)). 전체 복합 문서, Mac, 물리 모니터/IME/종이 인쇄 검증 완료가 아닙니다.

**Independent Linux final gate:** exact 928 sealed source entries and canonical1,022 hashes. Actual baseline10p, historic invalid clip400/repaired3p, workbook60p, chart42, restore7 and safe preflight. Native full-span page guards/move12p, continuum15 palettes, advanced gallery source/no-op, linked image and cross-slot body flow. Actual source-specific font preview via CDP Noto26 glyphs plus emoji fallback; PDF text exact (Type3 on Linux, not a claim of named embedded font). Windows exact staged smoke10p and historic guard400/repaired3p4,420 source exact. Known X34 unsupported metadata and linked-image gap behavior under independent .45 correction; not silently claimed resolved. No physical paper.

## 이전 버전 / Previous stable review (R0.4.43)

**Web R0.4.43** · [immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.43). 원본 GYO 950종/자산72(1,022 SHA 유지), native128, special14, 상담11, 임상 원본/교정본 각22. 원본 R54.5와 기존 사용자 문서는 수정하지 않았습니다.
- **쪽 번호:** T01–55 원본 baked 01과 동적 쪽번호 중복 해결. 정확한 원본 SHA·placeholder signature에만 삽입 복제본의 고정 글자1개 제거. 직접 열기/사용자 동일 그룹 텍스트/변조 원본 보호. T61 native, T01–55 변경 footer crop 한정, T56–61 pixel0, 실제 동적04 한 번. 기존 원본은 byte 보존.
- **마인드맵:** 입력61자 유효성 및 기존 값으로 잘못 적용 방지, current 부족 공간 명시/new page 선택, 7-node 재부모·색·cycle·history, 22-node 2→3쪽, native strict3. 원본에 없는 임의 XY 메타는 추가하지 않습니다.
- **각주·미주:** 두 각주와 한 미주 포함 실제 150문장 연속 본문2p+endnote, 3 note ID/type/body 및 원문 정확. 짧은 각주≤8, 각≤400자 범위 줄수 예약, 기존 분량 증가 시 명시 재배치/Cancel 원본 동일/Apply PDF3p, native6. 복합 다단·혼합·긴 각주 안전 제한 유지.
- **연결 그림:** 명시적 교체 모달 Ctrl+V, 중심/비율/원본 asset 보존, Cancel/history/PDF/native. +31 일반 연결 그림 및 다음 본문의 페이지 이동/복귀, 한 단과 두 단 검수, 원고/이미지 bytes·커서 유지, 특수 복합 문서 안전 차단.
- **장·목차·참조:** 5쪽 실제 H1 장 이동/TOC 교체, 그림·표 캡션과 교차 참조2, 인쇄 쪽02–05, GoTo TOC4/참조2 목적지 확인. 연결 caption 삭제/H1 없는 파일 차단, Undo/Redo/재열기/native5p.
- **모바일/compact:** 표·도해 wizard 전체 가로 overflow148/69→0, 넓은 표/preview는 해당 영역만 스크롤. 각주 textarea keyboard focus 스크롤. 실제 세 문서 편집→저장/재열기 bytes exact→PDF6p(각2p) 새 텍스트 전부 확인, 300DPI/JS0. `qa/mobile43/qa-mobile43.py`는 `GYO_ROOT`, `GYO_BROWSER`(선택)로 실제 재현. 화면 DPI는 브라우저 emulation이며 물리 모니터 검증이 아닙니다.
- 115개 수용 기준: 58 verified / 27 verified_limited / 30 partial ([matrix](functional-spec-web-115.csv)). 전체 복합 편집 및 Mac/물리 IME/인쇄/모니터를 완료했다고 주장하지 않습니다.

**Independent Linux final gate:** 926 exact source entries, 1,022 canonical hashes, common engine inputs unchanged. Actual baseline10p/clip3p/workbook60p/chart42/restore7, preflight fitting3p and historic invalid400. Notes2foot+end/150 source/boundary+expand; reference5p and six PDF GoTo links with invalid guards; linked images 1/2-column growth/shrink and 11 stable caret events; mindmap four actual cases including draft/placement/drag/22 nodes; folio6 model and actual T01/T45/T55/T56 page4 only04. Actual compact note and mobile table/diagram edit/reopen6p all body horizontal overflow0. Windows exact staged smoke10p and repaired clipping3p 4,420 exact. No physical paper.

## 이전 버전 / Previous stable review (R0.4.42)

**Web R0.4.42** · [immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.42). 원본 GYO 950종 + 자산72개(1,022 SHA 유지), native128, special14, 상담11, 임상 원본/교정본 각22. 원본 R54.5와 기존 사용자 문서는 수정하지 않았습니다.
- **쪽 설정:** 여백5–65mm/블록 간격0–30mm/단 사이2–30mm/높이≥150mm·너비≥28mm 및 빈 값 차단. 실제 4쪽 혼합 방향·여백 독립 설정, 2쪽 일반 연속 본문→가로2단3쪽6조각 4,290 nonspace PDF·native 정확, 고급 혼합 전체 reflow 안전 차단.
- **복제:** 연속 본문 UUID 독립 생성, 3→6쪽 원본·복제 독립, 부분 복제/삭제/순서·서식화가 story를 자르면 차단. Undo/Redo·재열기/native6쪽.
- **클립보드:** 실제 PNG/JPEG decode 및 EXIF 이미지 검사, 잘못된 입력 차단, 48MB source 제한, 이미지 중복 방지. GRID680 4×5 quoted TSV/빈칸/한글, Excel 복합 클립보드 2×2 네 셀 정확·이미지0; 병합/25열 차단, 단일 text+image 원본 정책 유지. 저장/재열기/native/PDF.
- **카운트다운 V22·각주:** 원본 strict 0–60, presets/±1, 폭/공간 및 새 쪽 선택. 각주2/미주1 객체에서 anchor 보호, 일반 한글 고정 본문 안전 편집과 fit, 과다 입력·시험지 역할 변조 차단, 실제 4p PDF와 source/history.
- **모달:** 32종 actual normal/compact + mobile/DPR subset 총96 상태, 1,152 Tab/ShiftTab 전부 모달 내부; modal/표시된 footer·Escape·preview96, drag48, source64 exact. 최종 integrated48 상태576 Tab/ShiftTab, JS0. 단순 쪽 찾기/링크/웹 카드 550px. 기존 mobile 표/도해 내부 가로 스크롤과 compact 각주 focus scroll은 알려진 후속 개선점이며, 물리 모니터 검증은 아닙니다. `qa/modal42/qa-modal42.py` 재현은 `GYO_ROOT`, `GYO_BROWSER`(선택), `GYO_MODAL_SAMPLE=1` 환경 변수로 가능합니다.
- **서식:** 실제 혼합 기존 문서 뒤 133/133 일반 서식과 archive 13/13 새 문서, 고급 보호3/3. 기존 T01–55 baked 쪽번호와 동적 쪽번호 중복 시각 문제는 .43 별도 검토, .42 원본 미변경. .41 gallery200 native/199 일반 Web 출력, 보호 S08 일반 출력 차단 유지.
- 115개 수용 기준: 52 verified / 29 verified_limited / 34 partial ([matrix](functional-spec-web-115.csv)). 기능 구현률 또는 전체 Mac/물리 IME/인쇄/복합 문서 자동 reflow 검증 완료 주장이 아닙니다.

**Independent Linux final gate:** exact 924 sealed archive entries plus canonical 1,022 hashes; common engine inputs unchanged. Baseline10p/clip3p/workbook60p, chart42 and restore7, fitting preflight3p and historic invalid400. Real four-page independent settings and single-story 3p/6 fragments, partial story blocked/full6p distinct UUID with independent edit/reorder. Fixed note2+1 anchor, duplicate/reorder, limit4001 and cancel, forged all3 API400. Native Clipboard PNG/EXIF/TSV4×5 and mixed priority, countdown0/1/60 and V17. Actual modal24 cross-width focus/bounds/footer and JS0, gallery6 append/source exact. Windows exact staged smoke10p and repaired clipping3p/4420 exact; original invalid denied. Known inherited baked folio duplication when T01–55 appended to destinations with auto folio is under correction separately, not a new .42 regression.

## 이전 버전 / Previous stable review (R0.4.41)

**Web R0.4.41** · [immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.41). 원본 GYO 950종 + 자산 72개(1,022개 SHA 유지), native 128, special 14, 상담 11, 임상 원본/교정본 각22개 유지. 원본 Windows R54.5와 사용자 GYO는 수정하지 않았습니다.
- **직접 편집:** 글자 크기 4–100pt, 행간 .8–4, 증가/감소 .5pt/.05, 문단 간격0/12.34/30mm, invalid31, 초기화 및 취소·Undo/Redo. 고정 텍스트 높이 맞춤 및 다른 개체 충돌 차단, native 4 cases18 source/geometry fields. 그룹 내부 구성요소 전환 시 미확정 텍스트/수치 보존, 원본 수동 그룹 이미지/글자/도형 범위, 특수 블록 보호. 실제 2/5개 그룹 및 native3; path 편집점 frame 밖 이동/숫자 오류 차단, curve/add/delete/history·native16.
- **비동기 승인과 취소:** 차트 Apply 직후 validation 도중 Cancel하면 늦은 서버 콜백이 다시 삽입하던 문제 해결. 실제 1,200ms 지연, Cancel→다른 모달→이전 결과 후 현재 모달 유지/원본 byte exact. 정상 Apply/Undo/PDF. 수정이 시작된 atomic Apply는 처리 중 닫기/취소/Escape 잠금, 오류 후 복원. 시험지 invalid/Cancel 및 정상 적용, 미저장 문서 선택, 모달 drag viewport. 개별 PDF 출력 취소는 유지합니다. 일부 짧은 모달의 Tab 경계에서 브라우저 기본 포커스 순환이 BODY를 잠시 경유하는 현상은 별도 .42 검증에서 보완할 예정이며, 모든 접근성 조합 통과를 주장하지 않습니다.
- **보기/미리보기:** 세로/가로×75/100/150/200, 원점/20mm grid/중앙선/여백/쓰기·자유·맞쪽·맞춤, GYO bytes exact, 보기 보조 도구 on/off PDF10쪽87,033,480픽셀 차이0. 문서 기본 디자인 헤더/꼬리말(개별 쪽 override) preview 390/768/1024/1440, 세 theme/기본 reset, native PDF 동일.
- **그림 주석:** Typst 없이도 실제 원본 이미지와 편집 가능한 주석의 공통 PDF preview. 너비172/82mm preview/PDF 2,823,495픽셀 차이0, 새 삽입/수정, 부족 공간 명시/새 페이지 선택, 파일 읽기 중 Apply 차단, 최신 파일만 사용, native T20 기존 anchor 복원/다른24개 source object 보존, Undo/Redo/재열기.
- **출력 사전 검사:** 이전 .39/.40 Linux 정상3쪽 rich 문서의 GUI false-positive clipping 보완. 정상 actual UI3쪽과 기존 direct PDF 26,110,044픽셀 차이0; 실제 오래된 clipping source page1/2는 계속 GUI 차단·direct400, 취소 원본 byte exact. 갤러리200 actual UI 선택/검색/source/native strict200, 일부 portable PDF 장기 검수 별도 및 보호 S08 기대대로 차단.
- 115개 인수 기준 상태는 49 verified / 25 verified_limited / 41 partial. 기능 구현율이 아니며 [functional-spec-web-115.csv](functional-spec-web-115.csv) 참고. 실제 Mac/모니터/물리 IME/종이 인쇄 및 모든 복합 편집 조합을 검증했다고 주장하지 않습니다.

**Independent Linux final gate:** 922/922 sealed source SHA, canonical1,022 unchanged, no engine source changes from .40; baseline10p/clip3p/workbook60p/chart42/restore7 actual. The former Linux false-positive GUI clipping case now exports fitting3p with 26,110,044 pixels identical to previous valid direct output; historical unsafe source remains blocked. Actual text4/100pt and .8/4 ratios, height/collision/increments/gaps, path1366/390, groups2/5 pending edits, chart latency cancel and exam busy/error, four-width document design, no-Typst annotation new/replace/race/crowded/original T20 anchor and preview172/82 passed. **Post-freeze validation:** actual gallery 200 native and 199 ordinary Web outputs, expected protected S08 denied; sealed matrix status remains 49/25/41. Windows exact staged smoke10p and clipping3p passed.

Run the existing Windows or Linux launcher using the installation and Hunspell build instructions below. Optional Typst formula/source features have separate dependencies; ordinary PDF output does not require Typst. This is public QA-review source, not the Electron runtime distribution.

## 이전 버전 / Previous stable review (R0.4.40)

**Web R0.4.40** · [immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.40). 원본 GYO 950종 + 자산 72개(1,022개 SHA 유지), native 128, special 14, 상담 11, 임상 원본/교정본 각22개 유지. 원본 R54.5와 사용자 기존 GYO는 수정하지 않습니다.
- **쪽 보기:** 표지 오른쪽 단독, 이후 2–3쪽 맞쪽 묶음, 마지막 여백, 별도 여러 쪽 보기/썸네일 키보드 이동, 실제 혼합 A4 10쪽·50/100/150/200% 12 caret/selection·크기 전환 및 scroll. 같은 엔진 화면 projection PDF10쪽87,033,480픽셀 차이0. 원본 native35개·10쪽 검사.
- **페이지 묶음/서식:** 교재·워크북·보고서 3종 앞/뒤 삽입과 빈 쪽 재사용, 연결 그룹 절단 차단, 기존 note/ref/group/image 보존. 실제 혼합 문서 6회와 Undo/Redo·재열기/native/PDF. 사용자 서식의 내부 참조 재매핑, 3쪽 두 번 복제→9쪽, 저장된 라이브러리 미리보기/다운로드/이름변경/삭제취소/삽입→6쪽, teacher-only 보호. 독립 복제 고정 텍스트는 안전한 상자 내에서만 수정, 각주 앵커·참조·다른 그룹과 지나치게 긴 텍스트는 차단합니다.
- **가계도:** 쌍생아/형제 순서 이동의 절대 index 오류 수정, 실제 3유형의 이동·취소·삭제·저장/재열기. C++ twin junction부터 연결선 rail이 시작되도록 수정. 일반81-model JSON/SVG byte exact; 3 twin+sibling에서 오직 rail 73단위 단축, 3 twin-only에서 불필요 rail1 제거, 다른 모델 데이터/표식 그대로. 기존 프로젝트 자체 빌드 [genogram-cli provenance](genogram-engine-provenance-40.json) 갱신. 87개 공개 합성 fixtures의 비교 스크립트 `qa/genogram40/verify.py` (환경변수 GYO_OLD_GENOGRAM/GYO_NEW_GENOGRAM). 간편 가계도 메모의 최종 적용/저장 시 누락 방지, 실제 두 인물 메모와 길이/좌표 오류/취소·UndoRedo·재열기 및 PDF.
- **직접 편집:** Jamo·복합 emoji 2단2쪽 14개 마우스/7개 키보드·복사, PageUp/Down, single/facing/continuous 및 palette guard. 자석 정렬은 화면 물리6px threshold, 쪽·구역·이웃 요소·그룹과 gap, Alt bypass/Escape 원본 복원; 실제 DPR1/2 × 100/125/150/200% 브라우저. 색상 100/50/0% 겹친 형광펜 범위와 PDF alpha, native3쪽; 번호55개 2쪽 경계 및 번호 동기화/checkbox native59개.
- **출력 검증:** 실제 12개 문서21쪽을 preflight 및 모든 페이지 proof/PDF @300DPI 비교하여 182,770,308픽셀 차이0, 원본 GYO byte exact. 600DPI 실제 raster4961×7016, 저해상도 이미지 경고1, 설치되지 않은 지정 글꼴 UI/3 API 차단 HTTP400. 실제 120쪽 출력의 시작·렌더 중·HTTP200 렌더 완료 후 느린 전송 중 취소3회, 다운로드/임시 파일 없음, 원본 보존 및 후속 정상 출력 성공. 물리 종이 인쇄는 하지 않았습니다.
- 115개의 원래 인수 기준 상태는 42 verified / 21 verified_limited / 52 partial. 기능 구현율이 아님. [functional-spec-web-115.csv](functional-spec-web-115.csv) 참조. 물리 모니터/고주사율·IME 후보창, 실제 Mac 및 종이 인쇄와 모든 복합 편집 조합은 별도 검수 범위입니다.

**Independent Linux final gate:** 920/920 sealed source SHA, fresh genogram engine compile, 81 non-twin exact/3 intended rail shortening/3 removal; actual twin3/simple memo, page-view12 caret and 10p 87,033,480pixels0; snap8 DPR and group/chart; native pack6, template9/fixed/ref guard; Jamo14 pointer/7 keyboard/3 view modes; baseline10p, clipping3p, workbook60p, chart42 and restore7. Actual A07 marker editing source/history passed and direct PDF3p preserved alpha100/.502/0 and text. **Known inherited limitation:** Linux GUI preflight may over-conservatively block the dense three-page marker fixture even though direct PDF fits; the same behavior exists in .39 and .40. That specific GUI PDF flow remains under correction, not claimed as passed. Windows staged smoke10p, clipping3p and actual old/new genogram87 cases passed.

Run the existing Windows or Linux launcher using the installation and Hunspell build instructions below. Optional Typst source/formula features retain separate requirements; ordinary PDF output does not require Typst. This is public QA-review source, not the Electron runtime distribution.

## 이전 버전 / Previous stable review (R0.4.39)

**Web R0.4.39** · [immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.39). 원본 GYO 950종 + 자산 72개(1,022개 SHA 유지), native 128, special 14, 상담 11, 임상 원본/교정본 각각 22개 유지. 기존 원본 Windows R54.5와 사용자 GYO는 변경하지 않습니다.
- **편집/레이아웃:** Rich 본문 상하/페이지 경계 이동, 단일·맞쪽 확대50/100/200%, Home/End 및 선택 서식·원본 복원. GRID680 직접 Ctrl+V, 역방향 Shift 선택, 빈 셀 포함 TSV 행·열 증대, 병합 오류·취소·Undo/Redo·재열기/native PDF. 1·2·3단 구역 변경 시 기존 story 및 고정 요소 유지, 실제 5쪽 170절·18조각/고정개체32와 native strict50개. 그룹 문맥 메뉴 우클릭/Shift+F10, 정렬/복제/삭제/앞뒤, 모바일390px 경계. 보고서 전체 문맥 메뉴와 모든 복합 story는 후속 범위입니다.
- **표지/차트/상담:** 표지11×5=55 조합의 실제 일곱 필드 저장·native/Web PDF 각각55쪽. TB24–33 색·흑백 테마 10종, 원본475 레코드/2,375 paint/200 hatch, TB30 데이터/행 편집. 상담 preset12 한국어 문구·원본 모델, 대화 120턴 제한 및 실제11쪽 native/Web 텍스트 일치.
- **고급 PDF:** 일반/시험지12 실제 역할×출력 방식 UI 조합 + 4 DRM 권한 조합 + mixed 이미지 CMYK/AES, 워크북 문서/학생/정답 각 live/outline/raster9개. 전체26개 PDF35쪽, 20개 잘못된 요청 거절. 300DPI 14개 독립적으로 역할 분리된 PDF의 재변환 비교 121,846,872픽셀 차이0. 256-bit AES, 틀린 암호 거절, 복사·인쇄 권한 및 워터마크, ICC bytes 일치/OutputIntent, 실제 3mm bleed와 재단선. 시험지·워크북 bleed는 별도 검증 전 차단합니다. PDF의 권한 제한은 뷰어 준수에 의존하며 화면 캡처를 완전히 막지는 못합니다.
- **Windows PDF 작업 안전:** 파이썬 표준 ctypes와 Windows SDK Job Object의 원자적 할당(STARTUPINFOEX JOB_LIST), private inherited handle, kill-on-close; 별도 native helper EXE 필요 없음. 기존의 Windows PID 열거/경합 경로를 대체하며 Linux 경로는 동일합니다. 실제 18건 3-way 동시 실행23쪽은 이전/새 엔진 300DPI 200,177,004픽셀 차이0. 정상/취소/응급 중단 후 분리된 child 제거, 기존 PDF 보존, 두 동시 저장 중 한 성공/한 거절, 잘못된 저장위치와 취소 임시 파일0. 일시적 기존 AccessDenied는 당시 보고된 재현이며 별도 동일 표본에서 재현하지 못했습니다. 새 경로가 그 PID 추적 작업 자체를 제거합니다.
- 실제 추가 검수: 기호4,133개/17분류, 그림16개 드래그·두 테마, 그룹2/5/10, 달력6, 가계도61 벡터 PDF 및 민감표식14 가시성. 115개 인수 기준 상태는 33 verified / 21 verified_limited / 61 partial. 기능 구현율이 아니며 [functional-spec-web-115.csv](functional-spec-web-115.csv) 참조. 실제 Mac, 물리 모니터/IME, 종이 인쇄는 완료되지 않았고 인쇄 시험은 별도입니다.

**Independent Linux final gate:** 916/916 sealed source SHA and canonical1,022 bank, baseline10p, clipping recovery3p, workbook60p, chart42, editing restore7 actual; grid5p and numeric boundaries, context commands, workbook advanced9/16p and six denied, two rapid cover-selection PDFs with all seven fields exact, plus nine invalid inputs rejected, legacy chart theme10/TB30 data edits, dialogue1/4/120 and counselor12 actual passed. Windows staged smoke10p + clipping3p also passed.

Run the existing Windows or Linux launcher following the installation and Hunspell build instructions below. Optional Typst source/formula features retain their separate requirements; ordinary PDF output does not require Typst. The public repository contains QA review source, not an Electron runtime or a live deployment.

## 이전 버전 / Previous stable review (R0.4.38.2)

**Web R0.4.38.2** · [immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.38.2). 원본 GYO 950종 + 자산 72개(1,022개 SHA 유지), native 128, special 14, 상담 11, 임상 원본/교정본 각각 22개 유지. .38은 독립 Linux 좁은 52mm 3단 본문에서 고립된 줄을 발견하여 공개하지 않았습니다. .38.1은 원문 개행을 추가하지 않고 제한된 선택적 줄바꿈 재시도를 보완했으나 편집 취소 복원 오류로 공개하지 않았습니다. .38.2는 선택적 글줄 편집 DIV와 textarea가 동일 최초 원문을 유지하고 Escape로 정확히 복원하도록 수정합니다.
- **편집 취소:** 실제 한국어 문단90조건 각각 Enter→Backspace→Escape·저장 원문 바이트 정확. 직접 7개 시험에서 356 최근 미확정 입력 복구·Undo·명시적 Save·그룹 Undo/Redo와 첫 줄/스크롤 유지. Windows 1,070 및 Linux 1,065 rAF 표본이며 물리 화면 60FPS/IME 후보창 실측을 의미하지 않습니다.
- **시험지:** Q41 구조 번호와 Q43 빈칸 보존. 실제 문항 16종, 67개 편집 구성, 64개 구조 기호, 취소·Undo/Redo·저장/재열기 바이트 정확. Windows 64개 역할 PDF80쪽 @300DPI, 16 학생 반복 픽셀 0차이, 학생 정답/해설 없음; 교사용 및 정답판 유지. 혼합3 문항4 PDF5쪽, 구판/원본54 및 변조18 직접 요청 HTTP400. 독립 Linux 재현 입력은 `qa/exam38/`에 포함; 실행: `python qa/exam38/qa-role.py http://127.0.0.1:PORT output_dir` (68 PDF85쪽).
- **편집/표:** 속성창 잘못된 X/Y/폭/높이 입력과 그림 비율, 수평/수직 화살표 경계 유효성 검사. GRID680 선 마스크·점선·테마·머리글·열폭/행 높이·패딩·정렬·병합/분할, 잘못된 삭제/폭 취소와 원본 보존. 새 직접 캔버스 TSV는 후속 검증 범위입니다.
- **도해:** 4개 화면폭의 블록 미리보기 전환·Escape·검색 유지; V17/V22 원본 선택 및 동적 위자드 분리. V120 모두 실제 삽입/편집·저장·PDF 및 Windows native strict, Cancel60/60. 가계도 독립 .ggram 파일 열기/저장/검증, SVG·PNG·A4 PDF. 300DPI 출력과 실제 저장 모델 검사; 모든 물리 장치의 화면 안티앨리어싱 동일성을 주장하지 않습니다.
- **한글 조판:** Windows·Linux 실제 15문단×3폭×2모드 90/90 원문·줄배치, 구두점 위반0, 좁은 52mm 실제 3단 220개 문장 2쪽6슬롯/Undo·Redo, 직접 CDP 한글 입력·Ctrl+B [4,8] 검증. Windows 이전 정상 30쪽 261,100,440픽셀 차이0. Rich/표/주석/혼합 구조는 기존 안전 경로 유지. 실제 물리 IME·후보창 및 모든 한글 어절에 대한 보장은 아닙니다.
- 115개 인수 기준 상태는 18 verified / 12 verified_limited / 85 partial. 기능 구현율이 아니며 각 검증 범위는 [functional-spec-web-115.csv](functional-spec-web-115.csv) 참고. Mac 물리 장치, 실제 출력 기기, 물리 IME 및 모든 원본 명령/혼합 조합이 완료된 것은 아닙니다. 인쇄용 워크북 고급 옵션과 Windows worker 개선은 후속 개발범위로 이 버전에 포함되지 않습니다.

Independent review uses the existing Windows and Linux launch instructions below; build Hunspell with the documented Python script and install Typst only for optional source/formula features. The public repository is source for QA, not a native or Electron release.

## 이전 버전 / Previous stable review (R0.4.37)

**Web R0.4.37** · [immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.37). 원본 GYO 950종 + 자산 72개(1,022개 SHA 유지), native 128, special 14, 상담 11, 임상 원본/교정본 각각 22개 유지. Windows와 Linux에서 실제 편집·저장·PDF 검증한 범위의 개선판입니다.

- 일반/혼합 서식 텍스트의 탭, 양방향 문자, 이모지 처리 및 입력·선택·클립보드 검증, 설치된 로컬 글꼴 적용 및 누락 글꼴 차단. 사용자 글꼴 rich 5쪽의 같은 렌더러 재투영 약 43.5M 픽셀 차이 0. 화면 확대와 PDF의 공통 좌표 계획을 사용합니다. 실제 모니터의 안티앨리어싱까지 동일하다는 뜻은 아닙니다.
- 차트 K31 좁은 폭 125mm의 원형 연결 그림 범례: 21 라벨 × 5 확대율 위치 검증. 좁은 배치에서 표에 표시되는 연결 3/7을 명시하고 7개 연결의 데이터 및 그림은 유지. 130mm 이상에서는 7개 모두 오른쪽 표에 표시. 기존 42개 기본 차트의 CLI 상태와 SVG/오류 출력은 이전판과 바이트 동일(기존 K41 실패 상태도 동일). 프로젝트 자체 빌드 chart_cli.exe만 갱신; [source/binary provenance](chart-engine-provenance-37.json).
- 가계도 7종 × 5 확대율의 모델 SVG 및 저장, 차트 실제 이동·크기 조절·Undo/Redo·재열기, 보호된 수식 위치 유지. 42개 차트 × 5 화면(210), 3,990개 라벨 검증.
- **독립 Linux 게이트:** 원본 archive 908/908 SHA, 공통 C++ 엔진/Hunspell 실제 재빌드, 설치 글꼴 102 anchor/36 클릭, emoji 36/RTL 240/tab 264 검사, rich 6쪽 및 긴 문서5쪽 동일 렌더러 재투영 픽셀 차이0; 일반 smoke10쪽, 클리핑 복구3쪽, 워크북 역할 분리60쪽. 기존 학생용 PDF의 정답·해설 보호와 원문 보존 유지.
- 115 기능군 검수는 [functional-spec-web-115.csv](functional-spec-web-115.csv)에 명시된 범위만 해당합니다. 모든 편집 조합, 전체 Mac 네이티브, 물리 프린터, 실제 DPI 및 입력장치의 검증을 완료했다는 의미가 아닙니다. 새 시험지 마법사 보완은 후속판 검증 중입니다.

Run the existing Windows or Linux launcher using the installation steps below (including the optional source-built Hunspell probe and Typst for source/formula features). Existing smoke, body-clipping and workbook-role tests remain available under `qa/`; the ordinary PDF route does not require Typst. This source review repository is not the Electron runnable distribution.

## 최신 검토판 / Previous stable review (R0.4.36.1)

**Web R0.4.36.1** · [불변 소스 태그 / immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.36.1). 원본 GYO950+자산72(1,022개), native128/special14/counselling11과 임상 교정 파생22 및 원본22 SHA 유지. R0.4.36은 독립 Linux 검수에서 rich 텍스트 기준선이 −0.75pt 달라 공개하지 않았습니다. .36.1은 실제 `textRendering`을 복제해 공통 기준선을 측정하며 상수 위치 보정을 하지 않습니다.

- **서식 본문 공통 좌표:** 기본 Pretendard 일반 rich 본문6쪽 18블록의 화면과 PDF 동일 SVG ordered attributes 및 원본 source, 300DPI 52,220,088 동일 렌더러 픽셀 차이0. Cold 장문5쪽 반복3회(15쪽, 130,550,220픽셀) 동일 기준과 내용 확인, 20회/200 최초 상태 및 Bold 지연 검수. 실제 서식/혼합 크기/marker/선택 범위/페이지 이동/모의 CDP IME/붙여넣기/저장·복귀. 다른 글꼴·복합 bidi/URL·emoji/tab, 모든 물리 IME/모니터에서의 동일성은 범위 밖이며 기존 fallback을 보존합니다.
- **임상/수식/고정 라벨:** TB45/46/49–61 15종 실제 점수 수정·저장·재열기·PDF, 5,670 공통 위치, 독립 integrated 15쪽 130,550,220 픽셀 차이0 (교정 candidate와 동일 렌더러). 수식22종 6쪽/640 공통 math glyph plan과 실제 PDF, fixed105/V30/V54 138 공통 anchor/3쪽, 실제 편집·복귀 검증. 표468/468과 세로/가로 혼합2쪽 기존 동일 렌더러 검수 보존. 이 수치는 모든 개별 PDF 뷰어 숫자 표현이나 다른 OS 화면 안티앨리어싱까지 동일하다는 뜻이 아닙니다.
- **각주·미주:** 미선택 메뉴 null 오류 및 빈 미리보기 수정, 실제 source1→출력2쪽 읽기 전용 미리보기와 기존 미주 편집, 원본 GYO 보존. 생성 출력 쪽을 편집 원본 쪽으로 오인하지 않게 구분했습니다.
- **Typst 서식함(85):** 명령6은 검증 범위의 편집 가능한 Typst ZIP을 생성하고 명령85는 사용자가 명시적으로 보관한 실제 ZIP을 목록·다운로드합니다. 독립 파일 이름 입력, 빈 이름/중복 거부, 경로 구분자 정제, 390/768/1366 화면에서 compact modal·키보드·클리핑 검사. 실제 브라우저 프로세스 종료/재실행 후 같은 프로필 및 origin 보존. 다른 브라우저/포트에는 공유되지 않습니다. 다른 경로의 OS 폴더 열기나 동기화 서비스를 제공하지 않습니다. 일반 PDF 내보내기는 기존 엔진이며 Typst 강제 사용이 아닙니다. Desktop 관리형 파일 저장/폴더 버튼은 별도 로컬 검토 범위입니다.
- 원본 379명령 정적 인벤토리: host235, template139, navigation5, 미연결0 (85는 제한된 관리형 브라우저 재사용 흐름). 이는 모든 명령의 모든 조건, 115개 기능군의 완전 동등성, 물리 Mac/인쇄 검증을 의미하지 않습니다. `all-tools-action-map-36.csv`, `functional-spec-web-115.csv` 명시.

**Independent Linux final gate (sealed R0.4.36.1):** 906/906 archive member SHA verified; exact app/rich module and canonical 1,022 bank hashes; rich6 + cold long5 =11 pages, 95,736,828 same-engine pixels @300DPI difference0, ordered SVG attrs and source exact. Baseline 4/10p, invalid imported body direct HTTP400 and explicitly repaired 3p/4,420 characters exact, authored workbook16 roles 60p with native page/marker mapping and student-private absent, chart diagnostic42 statuses. Earlier unchanged features independently verified (cold long15p, clinical15, formula22/6p640, notes2p, fixed3p138, caret42+10, table468/mixed2p and browser85 actual same-origin persistent process restart). Windows final staged 4/10p + repair3p passed and prior integrated browser85 actual save/download/restart/duplicate/source-preservation gate passed. No physical printing. Original R0.4.36 is intentionally not a public release.

Reproduce using `python qa/smoke-review.py`, `python qa/body-clip341-smoke.py`, `python qa/workbook34-smoke.py`; for the actual local-browser Typst library, set `GYO_ROOT` to the checkout, `GYO_TEST_CHROMIUM` to the tested Chromium executable if needed, and `GYO_TYPST` to optional Typst CLI, then run `python qa/command85/qa-command85-portable.py` (synthetic source and isolated persistent browser profile; local origin, no user data transfer). Rich6 synthetic common-coordinate parity: `python qa/rich-common36/qa-common.py` (set `GYO_QA_ROOT` and `GYO_QA_CHROMIUM` if needed). Existing canonical SVG and optional source6 reproducibility scripts remain available below. Use the installation and bundled Hunspell build/probe commands below.

## R0.4.35.1 release verification (historical)

**Web R0.4.35.1** · [불변 소스 태그 / immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.35.1). 원본 canonical GYO950 + 자산72(1,022개), 이전 native128/special14/counselling11 및 임상 파생22와 원본22의 SHA 보존. 기존 사용자 문서나 R54.5 Windows 프로그램은 수정하지 않았습니다. .35는 교차 플랫폼 검수에서 Linux 일부 표의 가운데 정렬 좌표가 달라 공개하지 않았습니다.

- **공통 조판 좌표:** 일반 본문 및 머리말, 꼬리말은 같은 측정 행 구간과 1/64pt 물리 좌표로 SVG 전체 행을 그립니다. 표·벡터·차트의 실제 조판 좌표도 같은 모델을 사용합니다. Windows 실제24쪽 × 3 줄바꿈 모드 × 5 확대(75–200%)에서 1,440개 화면/PDF 직렬화 좌표 배열, 각 문서4,349개 문자 순서 완전 일치(72쪽). 동일 엔진 물리 렌더링 비교는 Windows 장문148쪽 1,288,095,504픽셀 차이0, 세로/가로 혼합 2쪽 17,406,696픽셀 차이0입니다. Linux 표 414/468 → 468/468 기준점 일치, 혼합 3,962 → 0픽셀 수정. 실제 디스플레이 안티앨리어싱 또는 다른 PDF 뷰어의 문자별 수치까지 동일하다는 뜻은 아닙니다. 복합/고정/rich 및 다른 글꼴의 전체 기준점 검수는 계속합니다.
- **실제 편집:** 한국어 caret 42개와 빈 줄10개, 장문·스타일·좁은 다단의100/150% 클릭12/드래그12, 조합 문자·이모지의 UTF16 복사·UndoRedo 및 저장/재열기. 실제 합성 IME 검증을 거쳤지만 물리 키보드/모든 OS 입력기의 동등성을 주장하지 않습니다. 기존 본문 출력 누락 차단 유지: 잘못 배치된 원본 직접 HTTP400, 명시적 재흐름 3쪽 1,768/1,768/884=4,420 비공백 문자 정확; 취소·UndoRedo·보호 혼합 문서 차단 확인.
- **워크북:** 같은 쪽에 문항 연속 배치(지원되는 독립 native 문항, 기존 위치/순서 보존, 공간 부족 시 다음 쪽). 실제 16종 학생18/문서21/뒤쪽 정답·해설21쪽(60쪽) Windows native marker/page 매핑 정확, 학생 private 0 및 잘못된 일반/시험지 경로 HTTP400. 임의 복합 문항 배치나 모든 경우의 역할 동등성은 아직 검증하지 않았습니다.
- **선택적 편집 가능한 Typst 원고:** 명령6이 실제 `.typ`, 원본 이미지, OFL Pretendard 글꼴 및 컴파일 검토 PDF를 ZIP으로 생성합니다. 독립 Windows/Linux native 기본 텍스트·도형·이미지 합성3쪽 300DPI 픽셀0, 실제 수정 후 재컴파일, 보호/미지원 rich·chart 등 거부. 일반 PDF는 기존 공통 엔진으로 내보내며 Typst를 강제하지 않습니다. 명령85 OS Typst 서식 폴더는 아직 미연결입니다.
- **379개 원본 명령 정적 인벤토리:** host234, template139, navigation5, 미연결1(85). 정적 경로 수는 모든 조건의 실행률과 다릅니다. `all-tools-action-map-35.csv` 및 `functional-spec-web-115.csv`에 범위 기록. 실기 Mac, 실제 물리 DPI, 종이 인쇄, 115개 전체 기능 조합 및 native Windows 전체 픽셀 동일성은 완료라고 주장하지 않습니다.

**Independent Linux final gate (sealed R0.4.35.1):** 902/902 archive members verified, canonical 1,022 hashes retained, table exact 468/468 origins and mixed portrait/landscape all-content 17,406,696 same-engine pixels identical; baseline smoke four cases/10p; invalid clipping HTTP400 and explicit repaired source3p/4,420 nonspace exact; authored16 workbook three editions60p with native marker/page parity/student private absent; chart diagnostic42 statuses. Prior R0.4.35 plain source72p/1,440 canonical arrays, actual caret42+10 and optional editable Typst source3p passed; hotfix changes table precision and version only, app SHA identical. Windows final stage four smoke cases10p and prior body clipping direct guard/repaired3p pass, earlier integrated source actual 72p plus 60p and note/rich/copy/Undo tests passed. No paper printing.

Reproduce using existing `python qa/smoke-review.py`, `python qa/body-clip341-smoke.py`, `python qa/workbook34-smoke.py`. Additional synthetic-only browser/PDF tests: from a configured repository, set `GYO_ROOT` to the checkout path, `GYO_TEST_CHROMIUM` to the tested Chromium/Chrome executable if needed, and `GYO_TYPST` to the optional Typst CLI. Run `python qa/canonical-svg35/qa-anchor24-svg-portable.py`, `python qa/canonical-svg35/qa-svg-edit-copy-portable.py`, and (optional) `python qa/typst-source35/qa-typst-source35-portable.py`. These launch local loopback servers and produce only synthetic QA output. Follow the installation commands below (including the bundled Hunspell source build and probe).

## R0.4.34.1 release verification (historical)

**Web R0.4.34.1** · [불변 소스 태그 / immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.34.1). 기존 950 GYO + 72 자산(1,022개) 및 native128, special14, counselling11 원본 SHA 보존. 임상 교정 파생22 중 세 파일514/907/913의 62개 텍스트 y 위치만 별도 갱신; 원본 GYO 및 다른 파생 유지.

- **본문 출력 안전성 핫픽스:** R0.4.34는 독립 Linux 검증에서 저장 원고 일부가 PDF에서 누락되어 공개하지 않았습니다. .34.1은 실제 글꼴·정밀도·행 기준선 및 native GDI 행 모델의 높이 중 큰 값으로 재배치하고 마지막 적합 판정을 검증합니다. 기존 잘못 배치된 GYO를 자동 수정하지 않으며 실제 PDF 직접 API에서 문제가 있는 쪽을 안내하고 차단합니다. 사용자가 전체 일반 본문 재배치를 선택하면 원래 문자열 보존을 직접 검증 후 Undo 가능한 단일 거래로 적용합니다. 복합 보호·참고/각주 투영도 임의 수정하지 않고 안전 검증을 거칩니다.
- 실제 Windows native strict 재검증: 고유번호 240문장 세로1/2/3단·가로2단 17p, 24,960 비공백 문자 순서 정확, strict4/4; 일반/역할 스타일/좁은 3단 긴 문서 148p, 199,742 비공백 문자 순서 정확, strict3/3. 원본과 Web 줄바꿈/기준점까지 완전 동일하다는 뜻은 아닙니다 (일반 23/23, 스타일19/88, 좁은 다단0/242 원본 줄 배열 동일). X22 정확한 화면/PDF 공유 좌표는 .35 별도 작업입니다.
- 신규 도해 9축 선분의 미세 기울기 제거, 기존 의도적 대각선과 사용자 GYO 보존. 표 GRID680 실제 optical baseline 편차 개선(-0.955~-1.225mm → -0.193~+0.146mm); 화면/PDF 잔차 최대 .043mm는 아직 검증 및 개선 중입니다. 0 오차를 주장하지 않으며 안티앨리어싱과 실제 좌표를 구분합니다.
- K02 좁은 폭/긴 레이블 및 K14–19 축 제목 여백과 V17 눈금 배치 개선. 실제 Windows C++ 42/42 실행, 36 SVG 기존과 byte exact. 기존 프로젝트 소유 Windows chart_cli.exe만 두 변경 헤더의 새 빌드로 교체, chart-engine-provenance-34.json 소스/실행 SHA 기록.
- Native 103/104 연결 표와 반복 머리말, 후행 본문 재흐름, 혼합 영역 140문장 5쪽/15 슬롯, 원본 이미지+도형 상대 위치 보존. 안전한 일반 본문 rich modal, 명령356 이전 상태 복원/UndoRedo/PDF 실검증. 미지원 복합/보호 조건은 차단합니다.
- 일반 워크북 새 문서/검증된 일반 문서에서 원본16종 문항 추가, 문항별 정답·해설 배치/교사용 쪽 설정, 실제 5개 선택지 편집 시 ①–⑤ 번호 보존. Windows native 및 Web 학생18/문서21/뒤쪽 정답·해설21쪽, native marker 위치 및 페이지 수 60p 일치. 실제 사용자 브라우저 별도 11p + 선택지1p, 합계72p 검증, 학생 private marker0, 원본 bytes 보존. 현재 문항별 독립 쪽; 같은 쪽 연속 배치는 후속 판에서 검증 중입니다.
- 379 원본 명령 정적 인벤토리: host233, template139, navigation5, 미연결2(6 편집 가능한 Typst 원고, 85 native OS Typst 서식 폴더). 115개 모든 조건/조합의 완전 동등성, 실제 Mac/물리 DPI/프린터 출력이 완료되었다고 주장하지 않습니다.

Reproduce the authored 16-type role gate with `python qa/workbook34-smoke.py`; the synthetic `qa/workbook34/ordinary16.gyo` and expected marker-page JSON retain actual native comparison results. Existing raw question and ordinary/exam bypass remain blocked. The optional native-compatible Typst source ZIP and screen/PDF coordinate hardening are later candidates, not part of this public release.

**Independent Linux gate (exact sealed R0.4.34.1):** 895 archive member hashes verified, original bank 1,022 plus source native128/special14/counselling11, clinical22 derived and all 22 originals verified. Common C++ and Hunspell build inputs identical to the freshly rebuilt .34 Linux sources; chart diagnostic 42 statuses passed. Actual 124 PDF pages rendered at 300 DPI: baseline4 cases/10p; slash 1p (276 found, 272 enabled); 356 restored repeat3p/4,420 nonspace characters exact; numbered portrait1/2/3 and landscape2 cases28p/37,024 nonspace characters exact, invalid imported source HTTP400, explicit repair GUI3p + direct3p with full 4,420 characters and cancel/UndoRedo; unsafe mixed source HTTP400 without automatic repair, valid note/rich GUI+direct 16p; authored16 workbook student18/document21/key21p native marker/page match (60p), private markers absent from student PDFs, raw and ordinary/exam bypass blocked. Windows independently verified native strict17p (4 cases) and 148p (3 long cases, 199,742 nonspace) as above; staged current source body-clipping guard invalid source denied, repaired3p 1,768/1,768/884 nonspace exact, source bytes unchanged. The exact Windows staged current source also passed baseline4/10p and authored16 workbook student18/document21/key21p, 73 total actual output pages across those and the clipping repair. The public QA scripts include `python qa/body-clip341-smoke.py` and `python qa/workbook34-smoke.py`. Native/Web row breaks are not claimed identical. No actual paper printing.

## R0.4.33 release verification (historical)

**Web R0.4.33** · [불변 소스 태그 / immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.33). 기존 원본 950 GYO + 72자산(1,022개), 이전 native128, 임상 파생22의 SHA를 보존했습니다. 특수 도해용 원본 생성 GYO14개와 원본 개인 상담 JPEG11개는 별도 출처 및 SHA 매니페스트로 추가했습니다.

- 379개 원본 명령 인벤토리: host232, template139, navigation5, 미연결3(356 편집 취소 복원, 6 실제 Typst 원고 내보내기, 85 OS Typst 서식 폴더). R0.4.32에서 13개의 직접 경로를 추가했습니다. 정적 경로 수는 모든 조건의 실제 기능 실행률과 다릅니다.
- 본문 높이·긴 글 분할·간격·선택 뒤 문단, 구조 블록 간격 조정, 원본 그룹을 보존하는 정적 내부 요소 편집, 독립 본문/도형/이미지 직접 다단, 이미지 교체 및 실제 입력/Undo/Redo/저장·재열기 검증. 복잡한 연결·보호 레이아웃의 범용 변경은 안전 제한을 유지합니다.
- 원본 개인 상담 장면 11가지 교체 및 특수 V53/V55–60 old/live 14종 responsive 원본 적용, 실제 70개 원본 폭 비교와 14개 chooser/native roundtrip; 기존 원본 색상·요소는 보존합니다. 단락/글자 스타일과 페이지 기본값 편집, 별도 GYO_SKIN/GYO_ROLE typed metadata.
- 951 기존 검증된 일반 워크북의 정답·해설 문항 아래/문서 뒤쪽/숨김, 교사용 쪽 지정. 실제 Windows native 및 프린트 worker 18개의 문서/학생/뒤쪽 정답·해설 결과에서 페이지 수와 6 marker 페이지 매핑 일치, 학생용 6개에서 private marker0, 원본 bytes 보존. 직접 일반 PDF/시험지 학생용 경로 및 미설정 raw819 전용 workbook 경로도 차단합니다. 빈 일반 원고에서 951을 비활성화하여 새 보호 메타데이터로 편집을 잠그지 않습니다. 새 워크북 작성, 이미지 포함 보호 워크북, 미검증 메타데이터 및 긴 답지 분할은 후속 범위입니다.
- Windows native와 독립 실제 Chromium 사용자 흐름, 300DPI 합성 PDF 검증을 사용했습니다. 115개 전체 기능 완전 동등성, 모든 379 명령의 모든 조건, Mac 물리 환경 및 실물 인쇄를 완료했다고 주장하지 않습니다.

Reproduce the portable workbook role gate using `python qa/workbook33-smoke.py` after the local runtime setup below. The six files in `qa/workbook33` contain synthetic markers only, and the expected JSON records exact marker-to-page mappings from actual R54.5 native comparisons. The original R54.5 Windows editor and existing user GYO files were not changed.

**Independent Linux gate (sealed source):** 890 archive members and all canonical 1,022 / native128 / special14 / counselling11 / clinical22 derivatives and 22 corresponding originals verified. Common chart/genogram C++ and bundled Hunspell rebuilt on Linux. Actual 81 PDF pages rendered at 300 DPI: baseline4 cases/10p; slash V42 1p (276/276 searchable, 271 enabled including branches); imported workbook18 cases/56p exactly matching native source marker page positions, six student PDFs private markers absent and raw/general/exam bypass denied; five structured-gap UI/PDF cases/6p; 3body/image/group mixed-grid actual save/reopen/Undo 2p; six style UI/role-inheritance saved GYO/PDF6p. The Windows staged checkout independently passed the baseline four PDFs/10p and the same 18 workbook PDF cases/56p. The separately verified Windows integrated workbook UI saved/reopened a configured UTF-16LE source and downloaded a two-page student edition with no private markers or JavaScript errors. No paper printing was performed.

## R0.4.32 release verification (historical)

**Web R0.4.32** · [불변 소스 태그 / immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.32). 950 GYO + 72자산, native128, clinical22 파생본 모두 기존 SHA 그대로 보존. 379개의 원본 명령과 제품의 연결을 전수 조사한 결과(실행 전수 통과와 별개) 219 host, 139 template, 5 navigation, 16 unavailable입니다. R0.4.31의 43 unavailable 중 27개 연결을 개선했습니다.

- 실제 10 표/도형 명령의 원본 삽입, 967 선택 도해에 편집 가능한 레이블 추가, 91~96 표 정렬, 28311 페이지를 내 서식으로 저장. 951은 잘못된 시험지 화면 연결을 제거하여 unavailable로 정확히 표시합니다. 올바른 일반 워크북의 위치 정책과 보호된 시험지 출력은 별개입니다.
- 편집 단축키와 본문/부분 서식 전환, 자연스러운 본문+다단 배치, Undo/Redo, 원고 보존. V 도해 후보 선택 UI를 여러 진입점에서 통합하였으며 원본과 사용자 선택 교정 변형을 각각 유지.
- 차트 CSV/TSV/TXT 가져오기, 파일 인코딩 UTF-8/UTF-16/CP949, 셀 편집과 행열 추가/삭제. 42종 실제 edit/reopen/PDF 네이티브 소스와 geometry 검증; K39/K40/K33 실제 출력의 길이 보정, 41종 다른 CLI 결과 동일. 기존 프로젝트 소유 Windows C++ chart_cli.exe만 새 소스로 갱신; chart-engine-provenance-32.json에 소스와 바이너리 SHA를 함께 기록했습니다.
- 인쇄용 고급 옵션 미리보기와 실제 PDF가 일치하도록 수정: 선택된 page range/raster/outline/CMYK ICC/bleed/crop/워터마크, 출력과 원본 preflight 구분. 실제 이전 2쪽 세로 210×297mm preview 오류→선택 1쪽 가로 315×228mm bleed/crop, 300DPI RGB proof/산출물 0 pixel diff. 실제 outline 및 CMYK ICC /N4, AES256, 워터마크, 학생용 원문 답안·해설 없는 PDF, 잘못된 페이지 범위 차단. Proof는 시각 비교용으로 암호화·권한 제한은 실제 저장본에만 적용됩니다. PDF 권한은 화면 캡처 완전 차단을 보장하지 않습니다.
- 실제 물리 인쇄와 macOS/물리 IME·모니터 검증 미완료. 379명령 전수 실행, 115기능군 완전 동등성을 주장하지 않습니다. all-tools-action-map-32.csv는 구현 경로 전수 인벤토리입니다. 951 워크북, 별도 Desktop 뷰어 인쇄 연결 및 추가 UI 개선은 후속 작업이며 이 공개 Web 버전에 포함하지 않았습니다.

Run local installation and synthetic checks below. R0.4.31 remains at its immutable tag, with README-only wording correction on main history.

**Independent Linux gate (exact sealed R0.4.32):** 856 overlay member hashes, canonical 1,022 / 128 native / 22 corrected assets and their originals; freshly rebuilt common chart/genogram C++ and bundled Hunspell. All 42 chart CLI comparison cases agreed with the prior release except the intentional K14 histogram border stroke change (bin data and bar geometry unchanged); all 42 diagnostic statuses matched and valid SVG output matched its diagnostic mode. Actual 27 PDF pages rendered at 300 DPI across base smoke10p, slash1p (276/276 search, 271 enabled), combined writing1p (8/8 actions), three advanced output proof pages (outline, ICC CMYK+AES/watermark, student private text excluded and invalid range rejected), delayed six chart6p and histogram2p, populated grid2p, all-tools IDs103/71 each1p. Independent Windows staged checkout: base smoke10p, slash/V42 1p, 42 chart status comparisons (41 valid SVGs byte identical to diagnostic output; one rejected fixture), selected-print proof1p at 3721×2693/300DPI and exactly zero differing pixels; source2p and selected output1p preflight. Reproduce selected-option proof with python qa/print-proof-review32.py. These are scoped actual tests, not full physical parity or a claim of printing. Existing project-owned rebuilt chart executable SHA-256 and source hashes are paired in chart-engine-provenance-32.json.

## R0.4.31 release verification (historical)

**Web R0.4.31** · [불변 소스 태그 / immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.31). 이번 판은 원본 950 GYO+72 자산(1,022개)과 128개 네이티브 삽입 자료를 변경하지 않았습니다. 임상 라벨 교정 22종은 별도 파생 GYO로 제공하며 원본·파생 SHA를 매니페스트로 확인할 수 있습니다. 이전 사용자가 저장한 GYO는 자동 변환하지 않습니다.

- 임상 프로파일 65 기준선 라벨과 일부 MMPI-3 머리칸 간격 개선: 18개 신규/추가 교정본 실제 UI/PDF 및 Windows native save/reopen/PDF 검증, 65 기준선 좌표 보존, 일부 기준 라벨 6.5pt 조정. .30의 기존6종 중 2종 추가 교정, 4종 유지하여 총22종. 전체 임상 자료에 일괄적인 완전 무오차를 주장하지 않습니다.
- Approved536 실시간 편집 가능 22종 추가: 129개 native 비교, primitive 3,121개, 1개 overwide 거절. 8pt 이상 가독성 guard 및 최소 폭 117~150mm(개별 도해별 제한), 기존 old/172mm 소스 보존.
- V05/V08/V10/V15의 사용자가 승인한 선택형 교정 변형: 기존 두 가지 선택 항목 유지, 별도의 '흐름·정렬 수정형' 추가. 실제 5폭×4개 native PDF 비교, chooser16 및 native18 테스트. 각각 최소 폭150/144/125/125mm, 390/768/1024px chooser 화면. 기존 원본 128개 네이티브 삽입 자료 불변.
- 이전 R0.4.30 역할 보호 및 PDF 정확 좌표 검증은 유지합니다. 선택된 인쇄 고급 옵션과 미리보기 동기화 개선은 후속 작업이며 이번 배포본에는 포함되지 않았습니다. Mac/물리 IME/물리 DPI/실물 인쇄/115개 기능 완전 동등성은 검증 완료로 간주하지 않습니다.

Run the local installation and synthetic review scripts below. The previous stable code remains immutable at web-r0.4.30; the README-only correction of its axis proof is in main history.

**Independent Linux gate (exact sealed R0.4.31):** common chart/genogram C++ engines and bundled Hunspell freshly built on Linux; canonical 1,022 and 128 native source hashes retained, all 22 clinical corrected and their originals independently verified. Actual four smoke outputs (10 pages), slash/V42 (1 page), 22 clinical PDF outputs (22 pages), and actual revised V05 chooser/save/PDF (1 page) rendered at 300 DPI: 34 pages total. Root slash search 276/276, 271 enabled including branches. On Windows staged checkout, four smoke outputs (10 pages), V42 (1 page), 22/22 corrected route SHA verified, actual V05/V08/V10/V15 three-choice chooser and third-choice insertion/save/PDF (4 pages at 300 DPI), zero JS errors. To repeat these Windows or Linux synthetic chooser and route checks locally, run `python qa/clinical-approved-review31.py`; it includes one synthetic 172mm fixture, no real clinical data. These are scoped validations, not execution of all 271 available menu entries.

## R0.4.30 release verification (historical)

**Web R0.4.30** · [불변 소스 태그 / immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.30). 실제 Windows Chrome에서 아래 수정 사항을 검증했습니다. 기존 950 GYO +72 자산, 128개 네이티브 삽입 자료는 원본 SHA를 그대로 유지합니다. 이번 임상 교정 6종은 `assets/clinical-corrected/`로 별도 보존하여 새 삽입과 미리보기에만 사용합니다. 이전 원고를 열어도 자동 변환하지 않습니다.

- 글자 크기·행간: 전체/부분/체크/혼합 등 12 실제 UI 사례, 체크 표시와 번호 크기·여백, 9/11.5/18pt에서 300dpi 확인. Undo/Redo, PDF 및 저장 후 재열기 검증.
- 임상 차트 수평·수직선: T/TB 30개 후보 검사, PDF GYO 바이트 보존, PDF 벡터 선분 72,697개(점선 외곽선 등 반복 선분 포함)를 검사하여 수평·수직 계열 72,581개를 기울기 0으로 교정하고, 실제 대각선 116개의 좌표는 그대로 유지했습니다. 이 수치는 고유 GYO 객체 수가 아닙니다. T51/52/58 및 TB51/52/58 여섯 원본 파생 라벨 교정 자료는 실제 갤러리/슬래시 삽입·재열기·PDF·Windows native 6/6 검증.
- 시험지 보호: raw 문제/구판 답안 18종 × 9 경로 162/162 차단 유지. 정상 시험지 16종 × 학생/답안/교사용 48 PDF(64쪽), 학생용 합성 비밀 표식 0, 답안/교사용은 유지. 실제 Chrome UI20/20, JS0. Raw 문항은 무관한 삽입 버튼 대신 시험지로 시작 안내; raw 문항을 보통 PDF로 변환하는 우회는 허용하지 않습니다.
- V42 82/90/100/120/172mm와 V30 좁은 폭 레이블 배치, 자동 화면 배율·다중 선택 및 드래그 Escape 개선. 모든 실제 물리 모니터 DPI, Mac IME, 115 기능 전부 및 실제 종이 인쇄는 검증 완료로 표기하지 않습니다.

Use the local install instructions below. `python qa/smoke-review.py`, `python qa/native-slash-review.py`, `python qa/metadata-placement-review.py`, `python qa/image-geometry-review.py`, and `python qa/raw-exam-guidance-review.py` are synthetic local checks. No upload. Prior R0.4.29 stable source is preserved by its immutable tag.

**Independent Linux gate (exact sealed R0.4.30):** all 836 archive files and canonical 1,022 / 128 native supplemental assets, plus six corrected assets and their six originals matched the checksums. Removed 10 Windows binaries; C++ and Hunspell build inputs matched the prior actual Linux builds byte-for-byte. Base four synthetic PDFs (10 pages), actual slash/V42 (1 page) and all six corrected clinical assets (6 pages) rendered at 300 DPI: 17 pages total. Nine restricted route cases sampled (228/531/819 × three endpoints) correctly rejected with actionable guidance and no internal GYO_EXAM message. Actual mobile paper width 365.09px at 390px viewport, slash/mobile JS errors 0. Windows independently executed the raw 162-case guard, 48 valid-edition PDF outputs (64 pages) and 20 actual UI checks including real Q41 student generation. These do not imply complete native parity. Future changes to 65-item/header handling are R0.4.31 and not present here.

## R0.4.29 release verification (historical)

**Web R0.4.29** — [고정 소스 태그 / immutable source tag](https://github.com/tedkimpsy/gyobook-web/tree/web-r0.4.29). 원본 공개판은 웹 편집기 소스 및 합성 검수 자료이며 Windows 네이티브나 Electron 설치 패키지가 아닙니다.

- 원본 GYO 템플릿 950종과 자산 72개(총 1,022개), 이전 `/` 메뉴 전용 원본 자료 128개를 그대로 유지했습니다. `responsive-v-provenance.json`에는 27개 기존 원본 도해의 동적 배치 자료 및 4개 코드/데이터 SHA-256을 별도로 기록했습니다. V23/V30/V54 80–287mm, V42는 172mm 이상에 한정하며 나머지 원본 172mm 자료의 자동 확대를 지원한다고 주장하지 않습니다.
- 외부 R0.4.27 검수 9개 항목: 제목 Enter/Tab 크기 적용, 쓰기 본문 복사·붙여넣기·복제, 차트 한글 값 오류의 행/열 표시, 맞춤법 관련 제안, 임상 데이터 편집 진입, B/TB 검색 혼입을 개선했습니다. 글머리/번호 Tab 및 척도 범위 검증은 현재 판에서 정상 재검증했습니다. 마인드맵의 의미 읽기 순서는 원본/웹 PDF에서 root-first로 확인했고, 공간 정렬 방식만의 차이는 좌표를 왜곡해 고치지 않았습니다. 세부 결과는 `external-regression-29.csv`에 있습니다. 9개 모두 코드 수정했다는 뜻은 아닙니다.
- PDF 래스터 이미지 실제 좌표를 정밀하게 개선했습니다. Windows 실제 PNG 알파/JPEG/PNG 3개와 180×120 이미지 시험에서 최대 물리 오차 일반 0.000011mm, 여백 3mm+재단선 0.000047mm, 유효 300ppi 유지. 기존 가계도 벡터는 300 DPI 페이지 비교 픽셀 일치. 이는 모든 도형과 글자의 0오차를 주장하는 결과가 아닙니다.
- 이전 R0.4.28의 원본 `/` 메뉴 검색 276개, 128개 원본 삽입 자료 및 보호된 메타데이터 공존 작업을 유지했습니다. 실제 모든 기능, Mac 및 물리 IME, 태그 PDF 읽기 순서는 아직 전수 검증되지 않았습니다. 구형 교사용/원본 문항의 PDF 제한 안내를 개선하는 후속 작업은 이번 공개판에 포함하지 않았습니다.

**Run locally:** use the Windows/Linux/macOS steps below. `python qa/smoke-review.py`, `python qa/native-slash-review.py`, `python qa/metadata-placement-review.py` and `python qa/image-geometry-review.py` run synthetic review scenarios. This is not a claim of complete native parity. The nine external QA findings are documented with separate fixed, already-correct and expected-semantic outcomes. Raster-image physical coordinates are improved; other unverified layout and rendering paths are explicitly out of scope.

**Independent release gate (Linux, exact frozen R0.4.29):** all 1,022 canonical bank files and 128 supplemental native files matched SHA-256. With 10 Windows binaries removed, C++ chart and genogram engines and the bundled Hunspell rebuilt successfully. The unmodified local launcher started without GYO overrides. Four base smoke PDFs (10 pages), native slash V42 (1 page), reference (4 pages, page 1 to page 4 GoTo), mixed raster (2 pages), and real heading Enter/Tab (2 pages, 30.000pt Korean/English text) were rendered at 300 DPI: 19 pages total. Student-only PDF contained no private markers; signed labels and formula 22 remained intact. Mixed-raster physical transform error was at most 0.00001095554mm. Slash root 36 + 2 web extensions, 276/276 search results, 271 enabled including submenu routes; chart submenu 38, Escape/caret restoration, mobile 390px and JS errors 0. These counts are scoped tests, not execution of all enabled commands. Windows staged checkout independently passed the four base PDFs, slash/V42, and four raster scenarios (7 pages) with alpha preserved, effective 300ppi and maximum measured transform error 0.00004692mm including bleed. Future raw-exam guidance and clinical straight-line correction are not part of this tagged release.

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

## R0.4.29 changes

Writing title size commit, copy/paste/duplicate for independent body paragraphs, chart validation, contextual spelling suggestions, clinical entry and exact alias search; prior behavior reverified where no defect reproduced. Exact raster-image PDF affine transforms and authored responsive native diagram paths within explicitly supported widths. The separate provenance manifest identifies the 27 authored part sources; no canonical bank files changed. See current review summary above for scoped evidence and limitations. R0.4.28 and prior tags remain immutable.

## R0.4.30 changes

Clinical straight-line SVG endpoints use exact GYO coordinates, with minimum view bounds independently preserved. Six user-authorized clinical label variants have separate SHA old/new provenance. Inspector typography and mixed selection, responsive V42/V30, safe drag and auto zoom improve usability. Raw protected-exam and legacy clinical answers retain fail-closed export guards and receive actionable guidance. Existing canonical templates and saved GYO are not rewritten. See current scoped evidence and explicit limitations above.

## R0.4.31 changes

Clinical 65 guide label and header alignment changes use 22 separate corrected asset variants, preserving the canonical templates and saved documents. Approved editable diagram source support extends to 22 families at documented minimum widths; four explicitly approved alternatives retain their prior originals. Actual reviewed cases and limitations are described above. No new third-party runtime dependencies.

## R0.4.32 changes

Native command routing, shortcuts, page-template save and table alignments, mixed flow, chart source import/editor and histogram geometry, synchronized visual PDF proof and advanced print settings. The original bank and derived clinical/visual assets are unchanged. Remaining disabled routes are documented rather than misrouted. No physical print claim.

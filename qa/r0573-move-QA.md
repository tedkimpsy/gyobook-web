# Synthetic block movement / resize UI regression
Run from a clean repository with dependencies installed (Python playwright, requests, pymupdf; Node). Start a separate portable review server (GYO_PORTABLE=1 and GYO_JOB_MODE=portable, GYO_PORT=9748), then:
- python qa/r0573-move-ui.py
- python qa/r0573-resize-ui.py
- python qa/r0573-move-safety-ui.py

GYO_MOVE_QA_URL can select another local test instance, GYO_MOVE_QA_BROWSER defaults to Chrome (empty selects Playwright's Chromium), GYO_MOVE_QA_OUT defaults to temp/gyo-r0573-qa.
The six fixtures are generated synthetic QA documents, not user manuscripts. The scripts open them through the normal GUI and download new copies into the evidence directory; they do not modify repository assets. The 81-page story is a synthetic repeated text regression fixture. The exam fixture uses artificial question/answer strings and default application templates.

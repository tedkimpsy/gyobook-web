# Portable print worker and Electron integration

## Scope and decisions
This is an independent Windows-tested source candidate derived from Web_Print_Integrated_11. No Windows job-supervisor.exe or other custom print process helper is present in this candidate. It is not a packaged Electron app and does not claim macOS/Linux verification. The current .11 renderer was used only as a test fixture; integrate the worker adapter into the latest common Web renderer and regenerate export-worker from that renderer. The same GYO source and existing role projection/export security remain authoritative.

### Runtime
- Node engine executable: GYO_NODE (packaged Node runtime recommended) or current Node process.execPath. For Electron main, a separately shipped Node binary avoids Electron-run-as-Node fuse/packaging assumptions.
- GYO_JOB_MODE=portable (default). Optional native mode fails immediately unless existing Windows helper is present; do not fallback silently on failure.
- GYO_PYTHON: bundled or explicitly installed Python interpreter. Windows tested Python3.12, package versions requirements-portable.txt. Probe checks psutil, PyMuPDF, Pillow, NumPy, Playwright and actual browser executable. GYO_CHROME may choose a bundled Chromium or OS-installed Chrome/Edge. Browser location can be Playwright's bundled Chromium if installed. No external network requests during printing.
- GYO_CHART_ENGINE optional path to the actual OS-built common C++ chart CLI. If absent, text PDFs still export; data chart output explicitly fails rather than becoming blank. Chart and genogram common engines are built per OS; optional Windows-only editing helpers are not part of PDF job supervision. The current chart source has native dependencies only in its existing domain; do not imply all original Windows wizards have been ported.
- Runtime capability endpoint /api/print-runtime; return availability, platform, proof/physical/role support, and chart engine status. UI disables chart insertion when catalog unavailable.
- Before redistributing binaries, review PyMuPDF AGPL/commercial licensing and third-party fonts/browser/dependencies; this package only contains source/test files, no bundled third-party runtime.

### Process safety
Node creates an exclusive private temp job directory. Python portable supervisor launches only that job's trusted worker, tracks process tree by PID + creation-time, and journals known descendants. Cancellation marker is local, polled every20ms. The supervisor suspends owned root/children, terminates them, checks for survivors, then exits; POSIX worker owns a new session/group. The watchdog uses identity-verified emergency cleanup only for that job. If ownership/termination cannot be confirmed, fail closed and retain private stage for cleanup rather than remove files underneath a live process. Results published only when complete PDF or validated JSON proof. In Windows built-in Python os.rename provides atomic no-overwrite destination publication; same-directory hardlink on POSIX, fail closed if unsupported. No cross-platform process safety promise until actual Mac/Linux and packaged hardware tests.

### Electron main/preload
- Use BrowserWindow contextIsolation=true, sandbox=true, nodeIntegration=false, webSecurity=true, navigation/new-window deny by default, no arbitrary shell calls. Restrict app protocol/static assets to exact allowlist.
- registerPrintIPC in portable-print-service.mjs registers only print-capabilities/start/wait/cancel/page/save/dispose for the trusted main frame and owning WebContents ID. Use exact app://gyobook URL allowlist, not arbitrary origins. The renderer cannot send a filesystem destination or process executable. Main selects destination using dialog.showSaveDialog and uses exclusive publish, no raw PDF bytes exposed to renderer. Preview is a separate unencrypted job; page PNG rendered 300dpi and returned to UI; output can be secured only in final authored job.
- electron-print-preload.cjs exposes these seven scoped functions, no generic IPC or filesystem.
- Job token is random, owner-bound; max2 outstanding jobs, 10min expiry, cleanup on window close. Keep tempBase in an explicitly managed private app temp directory. No browser URL access or server port needed for print IPC. Existing Web application routes can call same executeExport; future shared renderer changes must be merged, not overwritten.
- Actual Electron package, signed installers, native dialogs, process kill on Mac/Linux, bundled Chromium and licensed Python runtime, print hardware, fonts on each target system must still be validated. Mock IPC handler test uses actual backend and filesystem but is not an Electron GUI test.

## Windows QA results
- No job-supervisor.exe in candidate. Actual Chrome/Playwright/PyMuPDF portable profile.
- Ordinary mixed portrait/landscape A4 exact; student1/key1/teacher2 exact A4 and answer/explanation secrecy; roleLeaks0. Actual B12 links3, encrypted combined bleed/crop3p; source/target translated exact 9mm residual max0.000032pt. Browser download same 300dpi pixels as API. Missing destination page rejected. Missing explicit font rejected.
- 300dpi real proof UI. Active 120-page cancellation with 8 owned processes including live Chromium, zero survivors, zero downloads, directory cleaned ~126.7ms, retry2p.
- Fault injection: invalid bytes, intentional worker failure, owned child cancel and timeout cleanup, missing runtime, absent native helper mode. Atomic publication initial success, existing unchanged, canceled output absent.
- Actual common chart binary present: chart1p PDF. Missing chart binary: text2p still exports, chart output blocked, no blank substitution. 
- Mock trusted Electron IPC with actual backend generated student PDF, saved exclusive file, blocked wrong sender, created separate actual proof and rejected publication of proof. No packaged Electron test.

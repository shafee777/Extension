# Browser QA Report — Intern Tracker AI Apply

> **Follow-up:** QA-001 was fixed after the original baseline run. See [defect-log.md](defect-log.md) and the passing [QA-001 regression screenshot](screenshots/qa-001-fixed.png). Baseline test counts and failure screenshots below describe the pre-fix run; the regression result below supersedes QA-001's open status.

**Run date:** 2026-12-21  
**Environment:** Windows workspace; Playwright 1.66.1; Chromium 161.0.8219.4; actual unpacked MV3 extension loaded in a fresh temporary profile for each direct browser run. Test site was a local HTTP fixture on `127.0.0.1`. Candidate data was synthetic.  
**Boundary:** No source/config edits, dependency installation, real provider calls, real-site submissions, production API requests, real candidate data, or real resume uploads. The normal test build regenerated `dist/` output. The installed-extension smoke used the repository's existing `dist/` output and a temporary profile. No extension permissions were granted in a user profile.

## Executive summary

The real unpacked extension loaded and its popup entry rendered. In the isolated Chromium profile, profile fields and one education record saved to extension storage and survived reloading the extension page. A synthetic resume selection was stored as metadata only. Navigation among Application, Queue, Profile, Answers, AI, and Settings worked. The built-in mock provider connection test succeeded and made no external HTTP requests. The queue showed its empty state and displayed a manually seeded synthetic task.

The baseline run reproduced QA-001 in the actual extension UI. The follow-up fix below resolves it: ready-for-review now has no Pause control, and the actual-extension regression passes with no console/page errors.

The browser could not complete the real extension scan flow: clicking **Scan application** left the UI at “Requesting page access…” and the optional host permission remained ungranted. The test harness did not expose a permission prompt/decision surface. I therefore did not claim the app form was scanned, filled, reviewed, or submitted through the installed extension. Direct content-script fixture smoke passed, but that script uses a `chrome` bridge stub and is not equivalent to the service-worker/permission path.

## Results

- **Current individual specification IDs in matrix:** 257 (251 suite A–M cases + 6 end-to-end scenarios): 26 PASS, 0 FAIL, 80 PARTIAL, 137 BLOCKED, 14 NOT IMPLEMENTED. Error and console suites remain partial because the complete browser lifecycle was not exercised.
- **Observed direct browser check outcomes:** 13 PASS, 2 PARTIAL, 1 FAIL, 2 BLOCKED. These are the checks captured in `browser-session-evidence.json`; the matrix also includes checks not executed and features absent.
- **Automated tests:** `npm test` — 4 files, 23 tests passed. `npm run test:browser` — build succeeded and browser smoke passed. `node scripts/installed-extension-smoke.mjs` — actual MV3 service worker and extension UI smoke passed.
- **Direct browser execution:** actual extension loaded; synthetic profile/resume metadata persistence, UI navigation, mock provider test, local queue display and queue pause defect exercised.
- **Console:** no extension/fixture console errors during the base UI and mock-provider checks. The queue pause test produced one uncaught extension page error, recorded in QA-001.
- **Network:** no external HTTP request observed during the mock-provider check. No live provider/backend request was attempted.
- **Screenshots:** [`screenshots/profile-synthetic.png`](screenshots/profile-synthetic.png), [`screenshots/extension-application.png`](screenshots/extension-application.png), [`screenshots/queue-ready-pause.png`](screenshots/queue-ready-pause.png), [`screenshots/fixture-before-scan.png`](screenshots/fixture-before-scan.png). No submission screenshot exists because the actual scan did not pass the optional-permission step.
- **Traces/recordings:** not captured. Failed queue reproduction has a screenshot and browser error evidence; no Playwright trace was configured.

## Test environment and isolation

The extension was loaded from `dist/` using Playwright's Chromium executable in a uniquely named temporary profile. A local mock page served a synthetic application form. The profile used `QA-Synthetic`, `qa.synthetic@example.test`, `Example QA University`, and `mock-resume.pdf`. No candidate data or credentials were used. The synthetic resume bytes were only mock bytes in the profile metadata test; the extension page stored only filename/type/version metadata. No actual job-site file picker was reached.

The browser inventory exposed the ChatGPT in-app browser and MCP Apps, not a user Chrome window. Playwright's isolated Chromium was therefore used for browser tests. Native Chrome toolbar popup and side panel visibility could not be independently observed in this headless extension run. The extension popup HTML entry was opened directly; it is the same UI entry configured by the manifest.

## What worked

- MV3 extension loads; service worker starts; popup entry renders.
- Main navigation and empty application/queue states render.
- Synthetic profile and education data persist through extension-page reload.
- Resume selection in profile records metadata and states that the file is not retained/uploaded.
- Mock provider connection succeeds without an external request.
- Provider UI discloses that Chrome local storage is not encrypted.
- Local fixture browser smoke passed standard native field detection/fill/validation, Greenhouse mock detection, dynamic-field notification, submit initiation through the content-script test bridge, and CAPTCHA stop.
- Unit tests passed all 23 assertions, including transition/approval predicates, knowledge matching/sensitivity, mapping, provider parsing and key-free export.

## What failed or remains partial

- The original QA-001 reproduction is fixed and passes the follow-up regression. Broader queue scheduling and lifecycle behavior remains outside this focused fix.
- The optional page access flow remained pending in headless Chromium. Permission grant/denial and actual injected-content messaging were not verified.
- No end-to-end run reached the application task card using the actual worker and content script; form filling, validation, review, local submit approval, and confirmation remain unverified at actual-extension level.
- Popup was opened as its extension URL, not through the Chrome toolbar. Native side panel was not visibly verified.
- No live ATS site or live provider was used, per the test boundary. Lever, Workday, SmartRecruiters and Ashby are detection-only in source; they are not completed automation adapters.
- Multi-step forms, custom dropdowns, iframes, framework-controlled field readback, secure key storage, browser restart recovery and cross-surface synchronization were not demonstrated.

## Security and privacy observations

- Synthetic-only data was used. No API key was entered. Source and UI disclose that provider keys are stored in unencrypted `chrome.storage.local`; this is a known protection limitation, not a secure key-vault claim.
- The mock-provider run had no external request. Remote provider request paths were not invoked.
- Export key exclusion is covered by a passing unit test; UI export was not performed in the browser session.
- Site permission request did not complete in headless Chromium. The broad optional permission patterns and final host grant behavior need an interactive browser run before release.
- Source review identified review-freshness gaps: the mutation signature omits field values/select options, and submit-time expected fields omit blank reviewed fields. These were not runtime-reproduced because actual page scan was blocked. Treat them as source-backed safety risks, not observed browser defects.

## Release-readiness assessment

**Not ready to claim complete browser QA or release readiness.** QA-001 is fixed and its actual-extension regression passes. The actual extension-permission-to-form workflow, native side panel, approval controller, navigation/recovery and submission outcomes were not exercised end-to-end. Repeat those scenarios in an interactive Chrome/Chromium session, then verify a complete local mock application path before making a release claim. Do not infer real ATS compatibility from the fixture smoke.

## Files and artifacts

- [`test-matrix.md`](test-matrix.md) — all requested suite and scenario IDs, with expected behavior, observed result, status and evidence.
- [`defect-log.md`](defect-log.md) — reproducible defect record and follow-up recommendations.
- [`browser-session-evidence.json`](browser-session-evidence.json) — machine-readable direct browser observations and environment metadata.
- `screenshots/` — synthetic fixture and extension screenshots.

## QA-001 follow-up verification

- `npm test`: **31 tests passed** in five files, including eight new queue-focused unit tests.
- `npm run build`: production build passed. Vite emitted only its existing dependency annotation warnings for Zod comments.
- `npm run test:browser`: build and existing browser smoke passed.
- `node scripts/qa-001-pause-regression.mjs`: **PASS** in Chromium 161.0.8219.4. The actual unpacked extension rendered no Pause action for ready-for-review; mapping task pause changed and persisted `paused`; paused row showed Resume and no submit action; paused state remained after extension UI reload; resume changed/persisted `mapping`; no console/page errors.
- Evidence: [`screenshots/qa-001-fixed.png`](screenshots/qa-001-fixed.png).
- Ready-for-review control evidence: [`screenshots/qa-001-ready-no-pause.png`](screenshots/qa-001-ready-no-pause.png).

The fix does not make the broader application workflow release-ready: optional page permission and end-to-end form scan/submission scenarios remain unverified in the headless environment described above.


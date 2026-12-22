# Current Implementation Status

**Updated 2026-12-22.** E0–E11 implementation is present in this workspace. The extension builds as MV3, runs independently with local Chrome storage, and its packaged UI/content script, a mock Greenhouse page, an unknown ATS fixture, and the submission safety path have been exercised. See [README.md](README.md) for installation and commands.

## Verified

- `npm run build` succeeds and outputs `dist/manifest.json`, popup, side panel, background service worker, and a standalone content script.
- `npm test`: **79 tests passed** in eight files (including current-tab/task association, QA-003R radio preflight, QA-004 approval serialization, and synthetic submission endpoint outcomes).
- `node scripts/browser-smoke.mjs`: Chromium fixture UI/content script pass, including current-tab regression scenarios, universal and Greenhouse canonical fields, fill, validation, dynamic form-change detection, submit initiation, and CAPTCHA stop.
- `node scripts/installed-extension-smoke.mjs`: Chromium loaded the actual unpacked MV3 extension; service worker started and extension UI rendered.
- `node scripts/qa-001-pause-regression.mjs`: actual unpacked extension queue UI regression passes; ready-for-review exposes no Pause, preparation pause persists, paused state exposes Resume without submission action, and resume persists as mapping with no browser errors.
- No real provider API request, live job-site submission, or production Intern Tracker API call was made.
- QA-003 remediation: checkbox/radio fill and explicit replacement now read back actual checked/value state; review shows actual and proposed values separately; approval snapshots include all fields (including blanks and checked state) and preflight mismatch invalidates approval; phone syntax uses a permissive international format policy. Headed Edge local fixture verified replacement filling, checkbox check/uncheck, radio exclusivity, review read-back, and stale-value rejection with zero local submissions. Full report: [qa-003-remediation.md](qa/reports/qa-003-remediation.md).
- QA-003R unchecked-radio preflight fix: choice snapshots now store canonical answer, `checked`, and the DOM option identity (`optionValue`) separately. Targeted DOM/queue regressions, full unit suite, build, browser smoke, installed-extension smoke, and QA-001 browser regression passed. A fresh full headed Edge retest is **blocked**: the isolated Edge launch was rejected by the execution environment before the browser started. QA-003 therefore remains unverified and must not be marked passed. Details: [qa-003-radio-preflight-fix.md](qa/reports/qa-003-radio-preflight-fix.md).
- QA-004 automated safety checks: per-task approval and cancellation operations are serialized in the service worker; the content-script preflight also verifies the exact reviewed URL. Unit/mock tests cover duplicate approval, cancel/approval ordering, stale task/revision/URL, preflight rejection, worker recovery, uncertain outcomes, and six loopback endpoint behaviors. `npm test` passed 79 tests, the production build passed, browser smoke passed, installed-extension load smoke passed, and QA-001 queue regression passed. Actual headed extension submission through the synthetic form was not run, so QA-004 is **not verified overall**. See [qa-004-approval-submission-safety.md](qa/reports/qa-004-approval-submission-safety.md).

## Implemented milestones

- E1: MV3, TypeScript/React/Vite, popup and side panel entrypoints, worker and local storage.
- E2: user-started page scan after optional host permission, URL/form evidence, ATS recognition, engine/confidence display.
- E3: canonical native fields, mapping, fill/validation, stable DOM references, debounced MutationObserver form-change invalidation.
- E4: modular ATS contract/registry and Greenhouse DOM adapter; recognized unsupported ATS use universal fallback.
- E5: editable repeatable education, experience, and project records; deterministic mapping; resume metadata and per-task selection; legacy profile migration.
- E6: mock, OpenAI Responses, Gemini, and Anthropic provider adapters; multiple saved configurations and one active selection.
- E7: structured local answers, normalized/lexical matching, categories, edit/delete/reuse controls, history, and manual sensitive-answer handling.
- E8: persistent task records, state transition guards, pause/resume/cancel, startup and tab-close recovery. Pause is limited to states that allow the transition; ready-for-review is not pausable.
- E9: user-driven preparation with reusable-answer lookup, opt-in provider draft, edits, filling, and validation.
- E10: per-task approval bound to review revision and URL; content script compares reviewed field values before one submit attempt; visible confirmation vs uncertainty vs failure are distinct.
- E11: unit, browser-fixture, and actual unpacked MV3 smoke coverage.

## Known limits

- QA-001 is fixed: queue controls are rendered from the state machine, so ready-for-review has no Pause action. User queue transitions re-read persisted state, validate through the state machine, persist before refreshing the UI, and report transition/storage errors without uncaught action errors. Regression coverage is in `tests/queue.test.ts` and `scripts/qa-001-pause-regression.mjs`.

- QA-002 stale Current Tab state is fixed: the UI refreshes on tab activation/update/removal and window focus changes, and only displays a queue task when both its tab ID and saved URL match the active tab. Navigating to inaccessible, unsupported, or a different SPA URL hides the previous page's preparation details without changing its queue record. Returning to the exact scanned URL restores that same task. Coverage is in `tests/current-tab.test.ts` and the current-tab scenarios in `scripts/browser-smoke.mjs`; browser evidence is `qa/reports/screenshots/qa-002-stale-tab-cleared.png`.

- QA-003 remediation and the narrower radio contract fix are covered by DOM, queue, and browser smoke tests. `DetectedField.value` is the canonical observed answer; `mappedValue` is a proposal until fill read-back matches it. For choices, `checked` represents selection and `optionValue` represents DOM option identity. Approval still binds to task/revision/tab/URL and snapshots every reviewed field; preflight rejects value, selection, option identity, field-count, or element-reference changes. The complete fix has not passed actual headed-extension E2E because the isolated browser launch was blocked; see [qa-003-radio-preflight-fix.md](qa/reports/qa-003-radio-preflight-fix.md).
- QA-004 has automated evidence for task identity, tab identity, review revision, exact URL, duplicate suppression, cancellation ordering, rejected preflight, and recovery. The service worker marks missing confirmation or a lost post-dispatch response `submission_uncertain` and does not accept another approval for that task. The synthetic endpoint tests exercise success, 422 rejection, 500 error, four-second delay, connection termination after receipt, and duplicate requests. These are unit/mocked-browser and local-endpoint results; no complete actual-extension form submission was performed. The fixed 2.5-second confirmation check can leave a slow but eventually successful submission uncertain, and known HTTP errors are not classified separately from other unconfirmed outcomes. See [qa-004-approval-submission-safety.md](qa/reports/qa-004-approval-submission-safety.md).

- Only Greenhouse has an adapter and it shares native field extraction/fill behavior with the universal engine. The mock adapter has browser-fixture coverage, not live-site validation. Lever, Workday, SmartRecruiters, and Ashby are detection-only and fall back universally.
- Dynamic form changes invalidate review and ask for a rescan; the extension does not automatically navigate multi-step forms. Custom dropdowns and cross-origin iframe fields require manual handling.
- The queue persists and recovers tasks but does not autonomously schedule batch preparation or expose a concurrency setting. Each application is started and progressed by the user in its tab.
- Resume records are metadata only. The user selects the actual file in the job site's own file picker; the extension does not retain or upload resume bytes.
- Provider adapters were tested with mocked responses only. The user supplies model IDs; defaults may change with provider availability.
- Phone validation checks a broad international syntax (7–15 digits, optional leading `+`, and common visual separators) without country-plan lookup or normalization. It cannot establish that a number is assigned, reachable, or valid for a specific country; stricter use would need an explicitly chosen configurable policy.
- Provider keys are stored in `chrome.storage.local`, which this extension does not encrypt. Export excludes key material. No future backend integration/auth flow is implemented; endpoint definitions remain proposals.
- Queue state uses local storage with per-window UI snapshots; simultaneous editing from multiple extension surfaces can race. Avoid concurrent edits to the same task.

## Acceptance summary

The end-to-end standard-form scenario is verified with local mock pages and a real loaded MV3 extension shell. Broad claims of arbitrary ATS coverage, safe automation of every multi-step/custom control, autonomous queue scheduling, secure key-vault storage, and live backend/provider connectivity are not accepted as complete.

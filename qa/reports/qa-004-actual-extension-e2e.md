# QA-004 — Actual Headed Extension E2E Verification

**Run date:** 2026-12-22  
**Decision:** **PARTIAL**  
**QA-003:** Remains **BLOCKED**. This report does not change that decision.

## Executive result

The current unpacked extension completed an explicitly approved submission through the real headed Chrome UI to the loopback fixture. Scenario A recorded zero requests before approval and exactly one `204` request afterward, and the extension showed a visible success confirmation. A separate four-second delayed run showed the extension enter `submission_uncertain` at its initial 2.5-second check, then accept a late visible confirmation for the same task after one recorded `204` request.

The actual UI did not provide a second approval action while a submission was pending, so duplicate approval was **NOT VERIFIED** at the headed browser boundary. The disconnect fixture run returned an uncertain result but recorded two identical POSTs. A direct single-click submission to the same fixture, without an extension approval, also recorded two identical POSTs. That indicates a fixture/Chromium connection-reset replay, rather than proving a second extension approval, but it fails the fixture's one-record acceptance check. I did not use the recovery button because the recorder showed the request had been received.

There is no evidence here of an extension-issued second approval or automatic extension retry. However, mandatory duplicate approval and safe uncertain-recovery scenarios remain unverified, and the connection-loss fixture does not provide a one-record result in this browser. QA-004 therefore does not pass.

## Environment

| Item | Observed value |
|---|---|
| Browser | Google Chrome Stable `159.0.8154.110` (Official Build, 64-bit) |
| OS | Windows 11 26H2 |
| Browser profile | Existing isolated profile labeled `QA-003 Isolated`; not the Personal profile. It was not a newly created temporary user-data directory for this run and contained prior synthetic queue history. |
| Extension | Intern Tracker AI Apply `0.1.0`, unpacked from `dist` |
| Extension ID | `afadmimfenmhadaefpemkhgpmbjddlin` |
| Fixture | `http://127.0.0.1:57580/application?scenario=...` |
| Recorder | `http://127.0.0.1:57580/records`; in-memory and reset by stopping/restarting the fixture process |
| Host access | Loopback access was already granted in this isolated profile. No permission prompt appeared during this run. `dist/manifest.json` includes optional `http://127.0.0.1/*` access. |

The checked-in manifest source is [`public/manifest.json`](../../public/manifest.json); the browser loaded the generated [`dist/manifest.json`](../../dist/manifest.json). The generated manifest grants `storage`, `sidePanel`, `scripting`, `activeTab`, and `tabs`, with optional loopback host access. No production site, provider, API, candidate account, or external endpoint was used.

Commands used:

- `npm run build` — produced the `dist` build that was loaded in Chrome.
- `node qa/fixtures/qa-003-radio-preflight-server.mjs` — started the synthetic fixture on `127.0.0.1:57580`.
- The browser was an already available isolated headed Chrome session. No browser launch command was run in this verification.

The profile is isolated, but it was an existing QA profile rather than a fresh temporary profile. This limits clean-profile reproducibility. Queue history was preserved; the fixture recorder was reset before the delayed and disconnect runs.

## Actual headed extension scenario results

| Scenario | Result | Actual browser evidence |
|---|---|---|
| A. Explicit approval and successful submission | **PASS** | Task `11f1a858-7a96-4c8f-b6f5-76ec4b1da55d` used Project `QA-004 verified project`, Phone `+44 20 7946 0958`, relocation checked, Co-op selected, and a synthetic optional answer. It was reviewed and approved through the extension confirmation dialog. Recorder was `[]` immediately before approval; afterward it contained exactly one `success` record with HTTP `204`. The fixture page showed “Thank you for applying”; the extension showed confirmation observed. The A-specific approval-dialog screenshot was not retained; the actual dialog was seen and clicked, and the separate Scenario C dialog is captured. |
| B. Second approval while first attempt is pending | **NOT VERIFIED** | Task `16ea376d-3c7f-4ee0-af8f-34f49a0adee2` received one approval on a fresh delayed task. The UI moved to `submitting` and removed the “Review complete · Submit this application” action. The supported UI exposed no second approval action during the pending window. A second approval was not fabricated through a worker message or other bypass. The separate service-worker mock test covers two concurrent approval messages, but that is not headed E2E evidence. |
| C. Delayed success confirmation | **PASS** | Task `a4e9c41c-6778-4b33-a867-4b0a4c8d05b9`, URL `http://127.0.0.1:57580/application?scenario=delayed`. Recorder was empty before approval. At the initial 2.5-second check, the UI stated the outcome was uncertain and asked the user to check the website. The fixture later returned HTTP `204`; the same task then displayed “Confirmation observed on the application page,” and the page showed “Thank you for applying.” Exactly one delayed POST was recorded. No second approval or retry was issued. |
| D. Connection loss after endpoint receipt | **FAIL — one-record criterion; cause not attributed to extension** | Task `2397325c-be75-4055-8532-18605160f8a3` at `...?scenario=disconnect` was explicitly approved with an empty recorder. The page showed “Submission response unavailable”; the extension showed `submission_uncertain`. The recorder contained two `connection_terminated` records with the same multipart boundary and body size. A direct single click on the fixture’s own Submit button, with no extension approval, reproduced two records with an identical per-request boundary. The fixture HTML has one submit handler and one `fetch`; its endpoint calls `response.destroy()` after receipt. This is consistent with Chromium replaying a POST after the reset, but the Network panel was not used to establish the browser’s internal retry mechanism. The literal one-record criterion failed for this fixture path; it does not establish that the extension dispatched twice. |
| E. Explicit uncertain-outcome recovery | **NOT VERIFIED; safely left untouched** | The extension displayed `Submission outcome uncertain. Check the website before taking another action.` and an `I verified it was not submitted` control. The endpoint had received the request (in fact, the fixture recorded two). Since non-submission could not be established, I did not activate recovery, clear approval, or authorize another attempt. No recovery submission occurred. |

### Additional actual safety checks

| Check | Result | Evidence |
|---|---|---|
| Cancel after review / approval after cancellation | **PASS at the supported UI boundary; worker-message path NOT VERIFIED** | Task `1d3b7148-3fbb-4282-8858-afa71442c503` reached `ready for review`, then was cancelled from Queue. Queue showed `cancelled` and “Application task cancelled by you.” Reopening it returned to the application page with no preparation task or approval button. No endpoint record was created. This proves the UI no longer offers approval on that cancelled task; it is not a forged direct worker request test. |
| Form value mutation after review | **PASS** | Task `38c6c11f-8d9f-4a94-8c24-9e29719976c4` reached `ready for review`. I changed live Project from `Existing project` to `Changed after review`, then explicitly approved in the extension dialog. The extension returned to `needs_user` with `A reviewed field changed after approval. Re-scan and review the application again.` The submit action disappeared and `/records` remained `[]`. |
| URL change after review | **PASS at the UI boundary; direct worker URL-race path NOT VERIFIED** | A separate task at `http://127.0.0.1:57580/application?scenario=success&qa=url-review-run` was ready for review. Navigating the same tab to `...?qa=url-review-changed` cleared its preparation summary; the current-tab UI showed only the new URL and “Potential application page,” with no approval action. `/records` remained `[]`. The extension UI prevented the stale task’s approval, but the worker’s exact URL mismatch branch was not separately forced at dispatch time. |

### Scenario A record

Observed `/records` result after approval:

```json
[
  {
    "at": "2026-12-22T12:31:30.754Z",
    "scenario": "success",
    "status": 204,
    "contentType": "multipart/form-data; boundary=----WebKitFormBoundarymlpGWFGAF8jSD8ii",
    "bodyBytes": 583
  }
]
```

### Scenario C record

The live recorder output is preserved in [`scenario-c-records.json`](qa-004-e2e-evidence/scenario-c-records.json). It contained one `delayed` record with HTTP `204` and `bodyBytes: 356`.

### Scenario D and direct fixture control records

The actual extension-approved disconnect run produced two entries at `12:44:20.612Z` and `12:44:20.619Z`. Both had scenario `disconnect`, status `connection_terminated`, content type boundary `----WebKitFormBoundaryLkBwN6YCMmClI3cH`, and `bodyBytes: 356`.

After resetting the recorder, one direct click on the page’s own Submit button (no extension approval) produced two entries at `12:46:22.877Z` and `12:46:22.882Z`. Both had scenario `disconnect`, status `connection_terminated`, content type boundary `----WebKitFormBoundary5khCoIUu78TUz3im`, and `bodyBytes: 356`. This control is why the extension run’s two records are not attributed to duplicate approval.

## Submission identities and state observability

The task IDs above were observable in the extension’s field element IDs and were matched to the visible task state. The extension UI and fixture recorder do not display the persisted `submissionAttemptId`, `approvedRevision`, or numeric `tabId`. I did not extract private browser storage or export the full local profile. Therefore the exact headed-run attempt IDs and numeric tab IDs are **NOT VERIFIED**. Source and service-worker mock tests verify attempt binding, but do not replace these missing actual-run observations.

The actual UI states observed were:

- Scenario A: `ready for review` before approval; final visible confirmation observed.
- Scenario B/delayed duplicate-control task: `submitting`; the approval action disappeared.
- Scenario C: `submission_uncertain` at the initial check, then visible confirmation observed after the delayed page update.
- Scenario D: `submission_uncertain`; the recovery action was visible and left untouched.

## Errors and connection lifecycle

- Before the final source correction, Chrome’s extension Errors page retained `Uncaught SyntaxError: Identifier 'H' has already been declared`, with context `http://127.0.0.1:57580/application` and stack `content.js:1`. The UI had injected `content.js` before every scan, so a repeat scan parsed duplicate top-level adapter bindings.
- The correction now tries the existing content-script listener first and injects only after a failed message. After clearing the stale Errors-page entry, I scanned a fresh local fixture twice; the Errors page remained empty. The clean after-scan screenshot is [`extension-errors-after-clean-repeat-scan.png`](qa-004-e2e-evidence/extension-errors-after-clean-repeat-scan.png). The pre-clear historical error is preserved in [`extension-errors-before-clear.png`](qa-004-e2e-evidence/extension-errors-before-clear.png).
- The worker DevTools target opened as `background.js` and initially showed `0 messages in console`. Chrome’s own DevTools paste warning from a read-only diagnostic attempt is not an extension error. No `Could not establish connection. Receiving end does not exist.` message appeared during these final runs. The service-worker console was not continuously monitored through every submission, so absence of all worker errors is not claimed.
- Scenario D’s browser page and extension UI both reflected an uncertain response; the extension did not show success and I did not retry.

## Defects found and corrections during this execution

1. **Repeated scan content-script injection.** Actual repeat scanning produced the parse error above. `src/ui/main.tsx` now sends `SCAN` first and injects only after the no-receiver failure, through the new `src/ui/page-messaging.ts` helper. `tests/page-messaging.test.ts` covers existing-listener and missing-listener cases. The actual headed fresh-page repeat scan was clean after the correction.
2. **Preflight reason was hidden.** An earlier actual preflight rejection displayed only a generic message because the service worker ignored the content response’s top-level `error` when `ok` was false. `src/background/service-worker.ts` now surfaces that error when no `data.reason` is available. A service-worker mock regression covers this. The observed earlier failure was a safe pre-dispatch rejection; its exact underlying page reason was not retained by the old UI, so it is not attributed to a specific form mismatch.

These were narrow corrections allowed by the task’s execution-fix rule. They did not change provider integration, ATS detection, or the queue design. The current `dist` build was rebuilt and reloaded before the passing actual submissions.

## Automated and load evidence (separate from headed E2E)

| Command | Result | Evidence type |
|---|---|---|
| `npm test` | **PASS**, 93 tests in 9 files | Unit, queue, and mocked Chrome API tests |
| `npm run build` | **PASS**; two non-fatal Rollup warnings about Zod comment annotations | Production build |
| `npm run test:browser` | **PASS** | Browser smoke using mocked Chrome APIs and an injected content script; not actual extension E2E |
| `node scripts/installed-extension-smoke.mjs` | **PASS** | Unpacked extension load/UI/service-worker smoke; not submission evidence |
| Live `/records` reads and form interaction | **PASS for observed responses** | Direct fixture/endpoint evidence; recorder is local, in-memory, and reset by restart |

The focused tests verify duplicate worker messages, cancellation/approval ordering, stale task/revision/URL checks, recovery transitions, and no automatic submit after worker recovery. Those remain **UNIT / MOCK** evidence only. Actual headed UI checks covered cancellation before any further approval, URL change clearing the current-tab summary, and form mutation after review being rejected. The exact direct worker-message attempt after cancellation, dispatch-time stale-URL race, stale review-revision mutation, HTTP 422/500 classification, and worker termination during submission remain **NOT VERIFIED**.

## Evidence files

All screenshots are under [`qa/reports/qa-004-e2e-evidence/`](qa-004-e2e-evidence/):

- [`browser-version.png`](qa-004-e2e-evidence/browser-version.png)
- Scenario A: [`scenario-a-review-before-approval.png`](qa-004-e2e-evidence/scenario-a-review-before-approval.png), [`scenario-a-confirmation.png`](qa-004-e2e-evidence/scenario-a-confirmation.png)
- Scenario B: [`scenario-b-ready-review.png`](qa-004-e2e-evidence/scenario-b-ready-review.png), [`scenario-b-approval-dialog.png`](qa-004-e2e-evidence/scenario-b-approval-dialog.png), [`scenario-b-single-success-final.png`](qa-004-e2e-evidence/scenario-b-single-success-final.png)
- Scenario C: [`scenario-c-review-before-approval.png`](qa-004-e2e-evidence/scenario-c-review-before-approval.png), [`scenario-c-approval-dialog.png`](qa-004-e2e-evidence/scenario-c-approval-dialog.png), [`scenario-c-submission-uncertain.png`](qa-004-e2e-evidence/scenario-c-submission-uncertain.png), [`scenario-c-late-confirmation.png`](qa-004-e2e-evidence/scenario-c-late-confirmation.png)
- Scenario D: [`scenario-d-before-approval.png`](qa-004-e2e-evidence/scenario-d-before-approval.png), [`scenario-d-approval-dialog.png`](qa-004-e2e-evidence/scenario-d-approval-dialog.png), [`scenario-d-uncertain-ui.png`](qa-004-e2e-evidence/scenario-d-uncertain-ui.png)
- Additional safe rejections: [`cancel-task-ready-for-review.png`](qa-004-e2e-evidence/cancel-task-ready-for-review.png), [`cancel-task-persisted.png`](qa-004-e2e-evidence/cancel-task-persisted.png), [`form-mutation-ready-before-change.png`](qa-004-e2e-evidence/form-mutation-ready-before-change.png), [`form-mutation-approval-dialog.png`](qa-004-e2e-evidence/form-mutation-approval-dialog.png), [`form-mutation-preflight-rejected.png`](qa-004-e2e-evidence/form-mutation-preflight-rejected.png), [`url-change-ready-review.png`](qa-004-e2e-evidence/url-change-ready-review.png), [`url-change-cleared-current-tab.png`](qa-004-e2e-evidence/url-change-cleared-current-tab.png)
- Repeat-scan error history: [`extension-errors-before-clear.png`](qa-004-e2e-evidence/extension-errors-before-clear.png), [`extension-errors-after-clean-repeat-scan.png`](qa-004-e2e-evidence/extension-errors-after-clean-repeat-scan.png)

These screenshots corroborate the visible UI. Endpoint counts and final task states were additionally checked through the live `/records` response and accessibility tree; they are not inferred from images alone.

## Cleanup and limitations

- The fixture process was stopped after evidence capture; a listener check found no process bound to port `57580`. No production or external process was contacted. The browser was an existing isolated QA profile, not the user’s Personal profile. Its synthetic queue history was preserved, and the existing isolated browser was left open rather than closing a pre-existing session.
- No application submission was made after an uncertain result. No recovery action was approved, no source code was changed after the rebuilt test version, and no dependency was installed.
- QA-004 is **PARTIAL**, not PASS: Scenario B duplicate approval was unavailable through the supported UI, Scenario D’s disconnect fixture produced two records even in a direct single-click control, and Scenario E could not be safely authorized. The actual attempt IDs and numeric tab IDs were not visible. QA-003 remains **BLOCKED**.
- No commit or push was made.

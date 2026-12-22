# QA-004 — Approval and Submission Safety Audit

**Date:** 2026-12-22  
**Decision:** **NOT VERIFIED overall. Automated safety tests pass; full actual-extension form-submission scenarios were not run.**  
**QA-003:** Remains **BLOCKED** and explicitly deferred.

## Architecture inspected

The extension stores the queue under `chrome.storage.local` key `applicationQueue`. The state machine in `src/application/queue.ts` allows a reviewed task to transition from `ready_for_review` to `submitting` or `cancelled`. A task can reach `confirmation_observed`, `submission_uncertain`, or `submission_failed` from `submitting`; interrupted `submitting` work is recovered as `submission_uncertain`. Interrupted preparation states become `needs_user`. Recovery does not call the content script or submit.

Approval proceeds through these checks and actions:

1. The UI requires `window.confirm` and sends `APPROVE_AND_SUBMIT` with task ID, tab ID, and review revision.
2. The worker accepts messages only from an extension page, checks task ID/tab/revision and `ready_for_review`, then checks that the tab URL still matches the reviewed task URL.
3. The worker persists `submitting` and the approved revision before sending the reviewed field snapshot to the content script.
4. The content script checks the expected URL, field count and references, current values, choice selection and option identity, native validity, and an enabled submit control before `requestSubmit`.
5. The worker waits 2.5 seconds and looks for a visible confirmation phrase. A failed preflight becomes `needs_user`, clears approval, and advances the review revision. A lost post-dispatch response or missing confirmation becomes `submission_uncertain`.

## Findings and remediation

| ID | Severity | Finding | Result |
|---|---|---|---|
| QA4-001 | P1 | Concurrent approval messages for the same ready task could both pass the state/revision check before either persisted `submitting`, then dispatch twice. | **Fixed.** A per-task operation lock is acquired before the first asynchronous read. Concurrent duplicates are rejected; later requests are rejected by the final task state. Service-worker regression test passes. |
| QA4-002 | P1 | UI cancellation wrote the queue directly, so cancellation could race with an approval reading a ready task. | **Fixed.** Cancellation now goes through the worker and shares the per-task operation lock with approval. If cancel wins, approval cannot dispatch; if approval is already in flight, cancellation is rejected instead of overwriting the submitting task. Both orderings are tested with mocked Chrome APIs. |
| QA4-003 | P2 | The worker checked URL before sending the approval snapshot, but the content preflight did not bind that snapshot to the reviewed URL. A same-document/SPA URL change in the gap could reach an unchanged form. | **Fixed.** The worker now includes `expectedUrl`; the content script validates it and `submitPage` compares it with live `location.href` immediately before preflight. A DOM regression verifies no `requestSubmit` on a URL change. |
| QA4-004 | P2 limitation | An HTTP rejection, server error, delayed response, or connection loss after receipt is not distinguished as a known failure by the worker. It becomes `submission_uncertain` unless a recognized success phrase is observed. | **Open, safety-conservative.** No false success or automatic retry occurs, but the task may require manual endpoint/page inspection. A four-second success response also exceeds the worker's fixed 2.5-second confirmation check; a later visible confirmation does not reconcile the already-uncertain task. |
| QA4-005 | — | Full approval-to-endpoint verification through the actual extension UI was unavailable in this session. | **BLOCKED / NOT VERIFIED.** Direct endpoint, unit, and mocked tests do not replace actual-extension E2E. |

### Reproduction for fixed concurrency findings

- **Duplicate approval:** deliver two same-task `APPROVE_AND_SUBMIT` messages concurrently while the stored task is `ready_for_review` with the current revision. Before the fix, both async handlers could read the ready state before either wrote `submitting`. The regression sends two concurrent messages and verifies exactly one `SUBMIT_APPROVED` tab message.
- **Cancellation race:** deliver cancellation and approval for the same task concurrently. The regression verifies that whichever worker operation acquires the task lock first completes and the other is rejected; a cancelled task has no tab read or submit dispatch.
- **URL gap:** scan/review at one URL, then change `location.href` while preserving the form before content preflight. The regression verifies that preflight rejects and does not call `requestSubmit`.

## Test scenarios and results

| Scenario | Expected behavior | Result and evidence type |
|---|---|---|
| Duplicate approval requests | At most one submit dispatch for the task. | **PASS — unit/service-worker mock.** One of two concurrent messages is rejected; one `SUBMIT_APPROVED` dispatch occurs. Actual endpoint duplicate count was not tested through the extension. |
| Approval after cancellation | Cancelled task is rejected without tab access or submit dispatch. | **PASS — unit/service-worker mock.** Sequential post-cancel and concurrent cancel-first cases. |
| Cancellation while approval is in flight | Do not overwrite an active submission as cancelled. | **PASS — unit/service-worker mock.** Cancellation is rejected while approval owns the task lock. |
| URL change after review | Reject before submit. | **PASS — unit/service-worker mock and DOM unit test.** Worker rejects a changed tab URL; content preflight also rejects a changed live URL. |
| Form mutation after review | Reject changed values, choice state/identity, or field set; clear approval and advance revision. | **PASS — DOM/queue unit tests.** Includes the QA-003 unchecked-radio contract tests; this is not QA-003 E2E. |
| Stale review revision or untrusted sender | Reject without sending to the tab. | **PASS — unit/service-worker mock.** |
| Successful endpoint | Return synthetic 204 and record the POST. | **PASS — local HTTP endpoint test only.** The extension UI was not connected to this request. |
| Explicit rejection and server error | Return distinct 422 and 500 responses; do not claim confirmation. | **PASS — local endpoint tests; worker response classification mocked.** Worker maps absent success confirmation to `submission_uncertain`. |
| Delayed endpoint | Hold response beyond the 2.5-second confirmation check. | **PASS — local endpoint test** (4-second delay); **PASS — worker mock** for no confirmation at the check. Actual extension timing not tested. |
| Connection terminated after request receipt | Record receipt, close connection, and do not retry automatically. | **PASS — local endpoint test** records then disconnects; **PASS — worker mock** records uncertain outcome and one dispatch. Actual extension integration not tested. |
| Duplicate endpoint requests | Recorder exposes two requests if two arrive. | **PASS — local endpoint test.** This proves the recorder detects duplicates, not that an actual browser cannot create them. |
| Service-worker termination/recovery | Persisted `submitting` becomes uncertain; no automatic submit. | **PASS — queue and mocked-worker startup tests.** No real service-worker termination during a headed application run was performed. |
| Pause, resume and cancellation | Preserve valid transitions and block approval for non-ready tasks. | **PASS — queue unit tests;** `qa-001-pause-regression.mjs` also passed with the unpacked extension in headless Chromium. No actual application form was involved. |
| Explicit approval | Only a current task/revision from the extension UI can start the submission path. | **PASS — unit/service-worker mock.** The actual `window.confirm` interaction was not exercised in a headed QA-004 run. |

## Verification commands and results

| Command | Result | Evidence classification |
|---|---|---|
| `npm test` | **PASS**, 79 tests / 8 files | Unit tests, mocked Chrome APIs, and direct loopback endpoint tests |
| `npm run build` | **PASS**; two non-fatal Rollup comment-annotation warnings from Zod | Production build |
| `npm run test:browser` | **PASS** | Mocked Chrome APIs and injected content script; not full extension E2E |
| `node scripts/installed-extension-smoke.mjs` | **PASS** | Actual unpacked MV3 service worker and extension UI load in Playwright Chromium; not form submission |
| `node scripts/qa-001-pause-regression.mjs` | **PASS**, Chromium `161.0.8219.4`; no page/console errors | Unpacked extension queue UI regression in headless Chromium; not form submission |

The `qa/fixtures/qa-003-radio-preflight-server.mjs` fixture now supports deterministic `scenario` values: default/success (`204`), `reject` (`422`), `server-error` (`500`), `delayed` (4 seconds then `204`), `disconnect` (record request then terminate connection), and `duplicate` (records each POST). `GET /records` exposes `at`, `scenario`, `status`, `contentType`, and `bodyBytes`. Endpoint tests use an ephemeral loopback port; the operator fixture command remains `node qa/fixtures/qa-003-radio-preflight-server.mjs` on `127.0.0.1:57580`.

## Actual extension versus test doubles

- **Unit tests:** queue transitions, review snapshots, content preflight, task state, and service-worker handler logic.
- **Direct synthetic endpoint tests:** actual local HTTP requests to the Node fixture server; no extension or browser connected.
- **Mocked browser tests:** browser smoke replaces Chrome APIs and injects the content script.
- **Actual unpacked extension smoke:** Chromium loaded the extension worker and UI; QA-001 exercised queue controls. These are not approval-to-endpoint E2E.
- **Actual headed form submission:** **NOT RUN / BLOCKED.** No available isolated headed browser session was connected, and QA-003's prior execution-policy block remains in force. No extension-originated POST count, review dialog, live-page result, endpoint failure behavior, or full browser recovery result was observed in this phase.

## Remaining limitations

- The extension has no application-level timeout around `chrome.tabs.sendMessage`. If the worker is terminated with `submitting` persisted, startup recovery marks the task uncertain; a never-resolving message was not tested against a real MV3 worker.
- The fixed 2.5-second confirmation check can mark a slow successful response uncertain. The state is not automatically reconciled if the page later displays confirmation.
- Known HTTP 4xx/5xx responses are not classified separately from other missing confirmations. The task stays uncertain and requires manual inspection; it is not marked successful and cannot be retried through normal approval.
- No actual headed extension-to-endpoint run verified duplicate count, cancellation, URL, mutation, failure, delayed-response, connection-loss, or service-worker-restart scenarios.
- QA-003 remains **BLOCKED**. QA-004 did not attempt to complete or pass QA-003, and QA-005 was not started.

## Files changed

- `src/background/service-worker.ts` — per-task operation lock, serialized cancellation path, and exact URL in the content preflight message.
- `src/ui/main.tsx` — routes queue cancellation through the service worker.
- `src/automation/dom.ts` — rejects a live URL that differs from the reviewed URL.
- `src/content/content-script.ts` — validates and passes `expectedUrl` into preflight.
- `qa/fixtures/qa-003-radio-preflight-server.mjs` — deterministic synthetic endpoint scenarios and an importable server factory.
- `tests/service-worker.test.ts` — concurrent approval/cancellation, task identity, URL, revision, preflight, uncertain outcome, history, and recovery regressions.
- `tests/qa004-endpoints.test.mjs` — local endpoint outcome tests.
- `tests/dom.test.ts` and `tests/queue.test.ts` — URL preflight and interrupted-submission recovery tests.
- `scripts/browser-smoke.mjs` — supplies `expectedUrl` for the content-script submission request.
- `CURRENT_IMPLEMENTATION_STATUS.md` — evidence-backed QA-004 status.
- `qa/reports/qa-004-approval-submission-safety.md` — this report.

No dependency was installed. No production ATS, real candidate data, external provider, or production endpoint was used. No commit or push was made.

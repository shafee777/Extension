# QA-004R — Submission Outcome and Confirmation Hardening

**Decision:** QA-004R's source and automated regressions are implemented and pass. **QA-004 remains NOT VERIFIED overall** because an approval-to-endpoint workflow was not run through an actual headed unpacked extension. HTTP status classification is also not available to the extension worker with its current browser permissions and message contract.

**QA-003:** Remains **BLOCKED**. This work did not change that decision.

## Previous behavior

After the user approved a reviewed task, the service worker persisted `submitting`, sent `SUBMIT_APPROVED`, waited 2.5 seconds, and scanned the page for a success phrase. If it found none, it persisted `submission_uncertain`. A delayed success after that scan could not update the task. The task had no identity for a specific submission attempt. A new scan could also create another task while the prior task was uncertain.

The worker receives a content-script acknowledgement containing whether preflight started the page submit action, followed by page scan data. It does not receive the HTTP response status for the form request. The manifest has no `webRequest` permission. A page message such as “HTTP 422” or “HTTP 500” is page content, not reliable browser response metadata.

## Correction

- On an accepted approval, the worker generates and persists a unique `submissionAttemptId` with the task's approved revision before sending the command. The content command is bound to task ID, attempt ID, review revision, reviewed URL, and tab.
- The content script starts an event-driven DOM observer before `requestSubmit`. It records whether any recognized success phrase was already present. The initial worker check will not reuse a pre-existing phrase as confirmation; a late event must contain a newly appearing success signal. It sends a small confirmation message containing the same attempt identity and does not poll or wait for a longer arbitrary period.
- The worker accepts a late confirmation only from the task's top-level frame and matching tab, expected URL, origin, attempt ID, and approved revision. It updates only a task in `submitting` or `submission_uncertain`. Outcome writes are serialized and re-read persisted state so the timeout cannot overwrite a confirmation.
- The 2.5-second interval remains an **initial confirmation check**, not a request deadline or proof of failure. If no success phrase is visible then, the task becomes `submission_uncertain`. A later same-document confirmation can advance that same attempt to `confirmation_observed`. No retry is issued.
- A pre-dispatch tab lookup failure stays in `ready_for_review`, records that no command was dispatched, and sends no content message. A rejected content preflight becomes `needs_user`, clears approval, advances the review revision, and records that `requestSubmit` did not start.
- An uncertain task blocks a new scan for the same tab. The extension UI offers **I verified it was not submitted**. That action requires an explicit confirmation dialog and worker validation of the current task, tab, URL, attempt ID, and approved revision. It moves the task to `needs_user`, clears approval, advances the revision, preserves the attempt history, and requires a fresh review and explicit approval. It does not submit. A late response for the old attempt is then ignored.
- Service-worker startup recovery still converts persisted `submitting` to `submission_uncertain` without dispatching anything. Late outcome handling waits for startup recovery to finish.

## Outcome classification

| Outcome | Evidence available | Result |
|---|---|---|
| Visible success confirmation | Initial page scan or a post-submit DOM mutation tied to the attempt | **Confirmed as observed:** `confirmation_observed`. This records page confirmation evidence; it does not claim an independently verified backend record. |
| HTTP 422 validation rejection | The loopback fixture returns and records HTTP 422. The service worker does not receive the response status. | **Not separately classified by the extension.** Without a reliable browser status signal, the task remains `submission_uncertain` unless a visible success phrase is observed. |
| HTTP 500 server error | The loopback fixture returns and records HTTP 500. The worker cannot determine whether the server processed the request before returning the error. | **Not separately classified by the extension.** It remains uncertain; HTTP 500 is not treated as definite non-submission. |
| Pre-dispatch tab lookup failure | Mocked Chrome API rejects before the task is moved to `submitting` or a content command is sent. | **Not dispatched:** task stays `ready_for_review`, outcome records the lookup failure, and no submit message is sent. |
| Content preflight rejection | Content response explicitly returns `started: false`. | **Not dispatched:** task returns to `needs_user`, approval is cleared, and review revision advances. |
| Lost response after command dispatch | Mocked content-message rejection; the synthetic endpoint separately records a request before destroying its response. | **Unknown:** `submission_uncertain`; no automatic retry. |
| No confirmation at 2.5 seconds | No visible success phrase at the initial check. | **Unknown:** `submission_uncertain`; no automatic retry. |
| Delayed success after the initial check | Direct fixture returns 204 after four seconds; service-worker mock receives a matching late confirmation. | **Late confirmation:** the same attempt advances from uncertain to `confirmation_observed`. Actual extension-to-endpoint integration was not run. |
| Duplicate approval while pending | Concurrent worker messages for one task. | **Rejected:** one command maximum for the task. A later approval for an uncertain task is rejected unless the user uses the explicit recovery action, then reviews again. |

The test suite distinguishes fixture-level HTTP 422 and 500 responses, but it does **not** claim that the extension classifies those statuses. A reliable general status observer would require a separate permissions and request-correlation design; it was not added here.

## Regression coverage and results

| Check | Evidence and result |
|---|---|
| Attempt identity persisted and included in the content command | **PASS — service-worker unit/mock test.** Distinct application tasks receive distinct IDs. |
| Duplicate approval while pending | **PASS — service-worker unit/mock test.** One `SUBMIT_APPROVED` message; duplicate rejected. |
| Pre-dispatch tab failure | **PASS — service-worker unit/mock test.** Task remains ready, records no-dispatch outcome, and sends no tab message. |
| Preflight rejection and stale revision | **PASS — service-worker/queue unit tests.** Rejected preflight clears approval and advances the review revision. |
| HTTP 422 and 500 | **PASS — direct loopback endpoint tests** for the actual status and recorder evidence; **worker mock tests** confirm page-reported errors are not success. **Extension-level status classification is NOT SUPPORTED / NOT VERIFIED.** |
| Connection termination after receipt | **PASS — direct loopback endpoint test** records the request then destroys the response; **worker mock** remains uncertain with one dispatch and no retry. |
| Success after the 2.5-second check | **PASS — service-worker mock test.** Matching late confirmation advances only the same attempt. |
| Pre-existing success phrase | **PASS — service-worker mock test.** A phrase already present before the command cannot confirm the new attempt at the initial check. |
| Stale/cancelled or replaced-attempt response | **PASS — service-worker unit/mock tests.** Cancelled state, different attempt ID, revision, URL, or task state prevents update. |
| Worker recovery during submission | **PASS — service-worker startup mock.** Persisted `submitting` becomes uncertain with its attempt ID intact, sends no command, and can accept a matching late confirmation after recovery. |
| Explicit uncertain recovery | **PASS — service-worker unit/mock tests.** A fresh explicit decision advances to `needs_user`; stale success and approval do not reopen or submit. |
| Uncertain task scan block and late DOM signal | **PASS — `npm run test:browser` smoke.** Playwright checks the UI recovery control, that Scan is blocked while uncertain, and that a post-submit success DOM mutation emits the attempt-bound confirmation message. This uses mocked Chrome APIs and is not actual extension E2E. |

### Commands

| Command | Result | Evidence classification |
|---|---|---|
| `npm test` | **PASS**, 90 tests in 8 files | Unit tests, service-worker Chrome API mocks, and direct loopback HTTP fixture tests |
| `npm run test:browser` | **PASS**; includes `npm run build` | Playwright browser smoke with mocked Chrome APIs and injected built content script; not a headed extension submission |
| `node scripts/installed-extension-smoke.mjs` | **PASS** | Chromium loads the built unpacked MV3 extension and its UI/worker; does not submit the fixture form |

The build emitted two non-fatal Rollup warnings about Zod comment annotations. No dependencies or permissions were added. The synthetic endpoint suite in `tests/qa004-endpoints.test.mjs` uses an ephemeral loopback server created by `qa/fixtures/qa-003-radio-preflight-server.mjs` and covers 204 success, 422, 500, four-second delay, disconnect after receipt, and duplicate records.

## Remaining limitations

- HTTP response status for arbitrary form submissions is not observable through the current worker/content message path. 422 and 500 therefore remain uncertain in the extension, although the synthetic fixture and endpoint tests distinguish them.
- A late confirmation is supported while the original content-script document remains alive, including same-document form updates. A late confirmation after a full document navigation beyond the initial 2.5-second check is not established; the old observer is destroyed by navigation. The worker does not poll or infer success from navigation alone.
- The worker tests and browser smoke use mocks for extension APIs. The installed-extension smoke verifies loading only. No actual headed Edge/Chrome approval-to-endpoint run, browser-version record, endpoint count from an extension-driven submission, or screenshot was produced in this task.
- The explicit recovery action relies on the user having actually checked the website and verified non-submission. A mistaken user decision can still authorize a new reviewed attempt; the extension cannot independently prove a server did not process an uncertain request.

## Files changed

- `src/shared/domain.ts` — persisted attempt identity on each task.
- `src/application/queue.ts` — only the explicit uncertain-to-confirmed and uncertain-to-needs-user transitions are allowed.
- `src/background/service-worker.ts` — attempt-bound outcomes, conditional serialized late confirmation, startup recovery barrier, and explicit recovery authorization.
- `src/content/content-script.ts` — post-submit event-driven visible confirmation observer and pre-existing-phrase baseline.
- `src/ui/main.tsx` — block new scans while uncertain and require an explicit user recovery decision.
- `tests/service-worker.test.ts`, `tests/queue.test.ts` — outcome, stale response, recovery, duplicate, pre-dispatch, and startup regressions.
- `scripts/browser-smoke.mjs` — mocked browser checks for late confirmation messages and uncertain scan blocking.
- `CURRENT_IMPLEMENTATION_STATUS.md` — updated evidence-backed QA-004R status.

No commit or push was made. No real candidate data, production endpoint, ATS site, provider, or application submission was used.

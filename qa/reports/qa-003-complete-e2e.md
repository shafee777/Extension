# QA-003 — Complete Local Application E2E

**Run date:** 2026-12-22  
**Decision:** **FAIL**  
**Scope:** Audit-only. No application source code was changed. The report and evidence files were added under `qa/reports/`.

## Executive summary

The actual unpacked Manifest V3 extension ran in headed Microsoft Edge against a local synthetic application form. Detection, local permission grant, profile data loading, required-field blocking, review revision invalidation, explicit approval, one local submission, and visible confirmation were observed. The fixture endpoint held exactly one submission record after the deliberate approval; before approval it held none.

The workflow is not complete enough to pass QA-003. In the real extension, checkbox and radio values were skipped by filling, review fields with preserved page values were rendered blank, and editing a nonempty field did not update the page. A malformed telephone value also passed browser validation because the fixture provided no phone pattern and `type=tel` alone does not validate a phone format. These defects make the preparation and review display unreliable even though the manually completed fixture could be approved and submitted.

## Environment and evidence method

- Microsoft Edge 159.0.4402.72, headed, fresh isolated profile at `C:\Users\shafe\AppData\Local\Temp\qa003-edge-profile-1797928983618`.
- Unpacked extension loaded from the existing `dist` directory. Extension ID observed: `afadmimfenmhadaefpemkhgpmbjddlin`.
- Local synthetic fixture and record endpoint: `http://127.0.0.1:8766/application` and `http://127.0.0.1:8766/records`.
- Synthetic profile and `.test` email only. A tiny synthetic resume fixture was selected through the local page file picker. The endpoint was local and did not contact a production service.
- The AI draft was explicitly requested through the UI and the confirmation identified the mock `local-grounded-draft` provider. No external AI provider was called.
- Screenshots are in [`qa/reports/qa-003-evidence`](./qa-003-evidence/). Browser observations below came from the actual loaded extension unless labelled as smoke/unit/source evidence.
- The extension UI had no captured console errors or page errors during the headed run. A service-worker error listener was attached for the final observation and was empty; it was not attached for the entire run, so this does not prove there were no earlier worker errors.

## End-to-end workflow results

| Phase | Result | Actual observation |
|---|---|---|
| Detection and permission | **PASS** | First scan displayed Edge’s optional host permission prompt for `127.0.0.1`. After grant, scan results reached the extension UI. The page was classified `Unknown/custom` and selected `Universal browser automation`; 15 initial fields were shown. |
| Profile mapping | **PARTIAL** | Synthetic name, email, phone, location, education, experience, and skills mapped deterministically. Missing project/work-type/answer details were surfaced for user input. A saved reusable answer was suggested for review. Mock AI draft generation required explicit confirmation. |
| Form filling | **FAIL** | Text, email, telephone, select, and textarea values were present in the DOM. Direct fill of an unchecked checkbox and radio returned `filled: []`, `skipped: [field-13]`; the early “nonempty value” guard sees default checkbox/radio values (`yes`, `internship`) and skips them before their checked-state handling. The fixture’s radio and checkbox therefore required manual selection. File selection also required the website’s native picker, as designed. |
| Validation | **PARTIAL** | Missing required Project, Internship, Resume, and Why fields prevented readiness and kept endpoint records at zero. Invalid email was rejected. A malformed telephone string (`not-a-phone`) passed: the fixture used `type=tel` without a `pattern`, and native validity returned true. Correcting the email and phone allowed readiness. |
| Review | **FAIL** | The task reached `ready_for_review`, but fields with `status: detected` rendered “Existing page value preserved” and blank editable controls, despite their real values being in persisted task fields and the page. Editing Project to a new value incremented the review revision and cleared approval, but Fill & validate did not overwrite the nonempty page control. The extension returned to review while the page still contained the old project value. Thus the review proposal and the value that would be submitted could differ. This mismatch was not submitted. |
| Explicit approval and local submission | **PASS for the single exercised happy path** | Before the explicit “Review complete · Submit this application” action, `/records` was empty. The approval dialog named `127.0.0.1`; after the single deliberate confirmation, one synthetic record appeared and the fixture showed “Application submitted successfully.” The extension reached `confirmation_observed`. A later read still showed exactly one record; the submit control was absent. |

## Scenario matrix

“Actual extension” means the unpacked extension in headed Edge. “Smoke” means `npm run test:browser`, which runs a headless Chromium harness with mocked Chrome APIs and an injected content script; it is not equivalent to the headed extension run.

| ID / scenario | Result | Method and observed queue / endpoint result | Evidence and errors |
|---|---|---|---|
| A1 Permission, scan, classification | **PASS** | Actual extension. Permission was initially absent, prompt appeared, grant succeeded. Scan returned fields to UI; `Unknown/custom`, Universal engine. One task for the page after rescan. | `A1-permission-prompt.png`, `A1-scan-result.png`; UI errors: none captured. |
| B1 Profile mapping and reusable answer | **PARTIAL** | Actual extension. Verified synthetic profile mappings. Missing data remained for user input. Saved answer appeared as a suggestion and was not silently filled. Draft required a user confirmation and used the mock provider. | Scan/review screenshots; task values inspected in extension storage. |
| C1 Text/select/textarea fill | **PASS for observed controls** | Actual extension. DOM values for name, contact, location, education, experience, skills, Project, and Why were inspected. No claim is made for React-controlled or custom controls; fixture was a local native form. | `A1-scan-result.png`, review screenshots. |
| C2 Checkbox/radio fill | **FAIL** | Actual content-script message to fill `Willing to relocate=Yes` skipped `field-13`; radio similarly did not get filled. Both were manually checked only to continue the synthetic happy path. Root cause is source-level guard order in `src/automation/dom.ts:80-97`. | Actual message result recorded in run notes; source lines 80-97. No screenshot of the direct message. |
| C3 Resume handling | **PARTIAL** | Actual extension. Synthetic file selected through the local application page picker. The extension tracked filename metadata; it does not set arbitrary file paths. The fixture JSON record serialized the File object as `{}`, so endpoint receipt of file bytes was not verified. | `synthetic-resume.pdf`; `G1-local-submission-result.png`. |
| D1 Missing required field | **PASS** | Actual extension. Fill & validate moved task to `needs_user` and identified Project, Internship, Co-op, Resume, and Why as missing at that point. `/records` remained empty. | `A1-scan-result.png`; task/endpoint observations. |
| D2 Invalid email and telephone | **PARTIAL** | Actual extension. Bad email was rejected and associated with Email address. `not-a-phone` passed native validity; no phone pattern or extension-level format validation was present. | Run observation; implementation at `src/automation/dom.ts:101-104`. |
| E1 Review display | **FAIL** | Actual extension. Task was `ready_for_review`, revision 11 before the local form mutation; persisted `value`s were correct, but review input controls for detected values were blank. Render expression only displays `field.value` when status is `filled` (`src/ui/main.tsx:203`). | `E-review-before-approval.png`; `E-review-before-approval-after-rescan.png`. |
| E2 Edit after review | **FAIL** | Actual extension. Project edit changed queue to mapping and advanced revision; Fill & validate returned ready with edited `mappedValue`, while the live DOM remained `Local QA Dashboard` after the proposed edit to “Local QA Dashboard revised”. Submission preflight uses `f.value || f.mappedValue` (`src/background/service-worker.ts:43`), so source inspection indicates it would prefer the stale live value in this case. The mismatch was reverted and not submitted. | Source at `src/ui/main.tsx:113`, `src/automation/dom.ts:80-98`, `src/background/service-worker.ts:43`; final review screenshot is after rescan. |
| F1 Form mutation after review | **PASS** | Actual extension. Adding an optional field to the local form changed task from `ready_for_review` rev 11 to `needs_user` rev 12 and cleared approval. Re-scan produced one task with 16 fields; validation returned to `ready_for_review` rev 2 (new task record). | `F1-form-change-invalidated-review.png`; queue before/after inspected in extension storage. |
| F2 Explicit approval, one submission | **PASS for one happy-path attempt** | Actual extension. Queue was ready, revision 2, and endpoint had 0 records before action. One approval dialog and one action resulted in queue `confirmation_observed`, approval revision 2, and exactly 1 local record. A later endpoint read remained at 1. | `E-review-before-approval-after-rescan.png`, `G1-local-submission-result.png`; dialog text recorded; UI errors empty. |
| H1 Pause/resume | **PASS for preparation pause** | Actual extension. A mapping task was paused and resumed through queue UI; persisted state changed to `paused`, then `mapping`. No submit button was offered while paused; endpoint stayed empty at that time. This was before the final approval scenario. | Queue state observations; no dedicated screenshot. Unit coverage also passes. |
| H2 Service-worker restart | **PASS for safe recovery** | Actual extension. After the worker/browser session restarted during preparation, persisted task recovered as `needs_user` with “Preparation was interrupted. Re-scan this tab to safely resume.” No record appeared and no automatic submission occurred. | Queue storage observation; no dedicated screenshot. |
| H3 URL/tab isolation, cancellation, stale approval | **PARTIAL / not fully verified in actual extension** | Source checks require matching task ID, tab ID, exact review revision, current URL, and `ready_for_review` (`src/background/service-worker.ts:35-40`, `src/application/queue.ts:16-18`). Headless browser smoke verified tab switch, inaccessible URL, SPA URL change, return to the scanned tab, and queue unchanged with mocked Chrome APIs. Actual headed approval after URL navigation, actual two-tab isolation, and approval of a cancelled task were not exercised. | `npm run test:browser` output; harness at `scripts/browser-smoke.mjs`. |
| H4 CAPTCHA and ambiguous submit | **PASS in smoke only** | Headless browser smoke injected the content script and verified CAPTCHA stops submission and ambiguous submit controls are not clicked. Not tested against the actual unpacked extension in headed Edge. | `npm run test:browser` output; `scripts/browser-smoke.mjs`. |
| H5 Duplicate approval, endpoint failure, uncertain response | **NOT VERIFIED** | Only one approval was deliberately sent; record count remained one. No duplicate click, endpoint failure, or uncertain response was induced. Source has `submitting` and uncertain/failure states, but source inspection is not a browser test. | No evidence artifact. Source at `src/background/service-worker.ts:42-70`. |

## Confirmed defects

1. **Checkbox and radio fill is skipped.** `fillPage` checks `el.value.trim()` before its checkbox/radio branch. Native checkbox/radio values are nonempty even when unchecked, so the branch that sets `checked` is unreachable for ordinary controls. This was reproduced in the actual extension and required manual interaction.
2. **Review hides preserved values.** `TaskCard` renders `field.value` only when status is `filled`; detected fields with existing values show a blank editor alongside “Existing page value preserved.” A user cannot reliably verify the value that will be submitted from the review UI.
3. **Editing a prefilled control can show an unapplied proposal.** The fill layer intentionally skips nonempty controls. The actual Project edit test returned the task to ready while the DOM retained the old value. Submission constructs expected fields using `f.value || f.mappedValue`, preferring the old value. The UI proposal and page payload can therefore diverge without a clear warning.
4. **Telephone validation is not meaningful for format.** The fixture’s `type=tel` field accepts arbitrary text under native validity without a pattern. The extension’s validation delegates to `checkValidity`, so malformed phone input was accepted.

## Security and submission-safety observations

- The exercised submission required an explicit review action and a confirmation naming the local host. No record existed before approval; exactly one record existed after it.
- Source inspection shows approval checks the extension UI sender, task ID, tab ID, review revision, current URL, and `approvalMatches`; paused/cancelled states do not satisfy `approvalMatches`.
- The checkbox/radio and review/edit defects weaken informed review. They should be addressed before relying on the UI for real applications.
- No real ATS site, production API, external AI provider, or real candidate data was used.
- File contents were not proven to reach the endpoint: the local fixture’s JSON encoding recorded the File object as `{}`. The test proved only local file-picker selection and observed page filename.

## Existing test-suite results

- `npm test` — **PASS**, 6 test files and 37 tests.
- `npm run test:browser` — **PASS**. This command ran `npm run build` successfully, then passed the current-tab regression and browser smoke checks for UI rendering, universal/Greenhouse extraction, fill/validation, dynamic form change detection, explicit submission gate, and CAPTCHA stop.
- These are project-suite results. The browser smoke uses a headless Chromium harness with mocked Chrome APIs and injected content script. It does not replace the headed actual-extension observations above, and existing tests do not catch the confirmed checkbox/radio or review rendering defects.
- Build emitted two non-fatal Rollup warnings about comments in installed Zod files; production build completed.

## Readiness and remaining work

**QA-003 fails.** The manually completed local happy path reached visible confirmation, but the actual extension did not reliably prepare and display every field for informed review. Before rerunning this milestone, prioritize checkbox/radio handling, review rendering of preserved values, and an edit path that either updates the DOM or visibly distinguishes a proposal from the current page value. Add regression coverage for those cases and phone validation. Then exercise duplicate approval, failure/uncertain responses, URL changes after review, cancellation, and two-tab isolation in the actual extension browser session.

QA-004 submission-safety testing, QA-005 lifecycle testing, and QA-006 release audit remain separate milestones. This report does not claim release readiness.

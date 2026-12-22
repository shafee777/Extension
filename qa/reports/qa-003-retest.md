# QA-003R — Full E2E Retest After Remediation

**Run date:** 2026-12-22  
**Decision:** **FAIL**  
**Scope:** Audit only. No source code was edited. `npm run build` refreshed generated `dist` output for the unpacked extension.

## Summary

The current unpacked MV3 extension was exercised in headed Microsoft Edge 159.0.4402.72 against a loopback-only synthetic application at `http://127.0.0.1:57580/application`. The extension ID was `afadmimfenmhadaefpemkhgpmbjddlin`. No external provider, ATS, production API, or real candidate data was used.

Three of the four remediated form behaviors were observed working in the headed extension: a replacement for an existing text value reached the page, checkbox and radio state were filled correctly, and review displayed the actual and proposed values. `12-AB` was rejected with the phone syntax message; `+81 3 1234 5678` was accepted and applied.

The complete workflow **failed at submission preflight**. After Fill & Validate showed the task `ready for review` and the review values matched the visible page, explicit approval returned “A reviewed field changed after approval.” The persisted task returned to `needs_user`, `approvedRevision` was cleared, and the local endpoint record log remained empty. The code explains this as an unchecked-radio value mismatch: the task stored the unchecked Internship radio’s value as empty, while the live radio input’s `.value` was `internship`; the preflight compares `.value` for radios even when comparing checked state too. This is a confirmed blocker, not an environmental limitation.

## Environment and evidence method

- Actual unpacked extension loaded from the current `dist` build in headed Edge; existing isolated QA profile `Profile 1` was reused. It contained a prior synthetic task from the remediation run. The local fixture endpoint log was reset to empty for this retest.
- Fixture was served only on loopback at port 57580. POST `/submit` records the request in memory and returns a synthetic success page. The fixture log endpoint was `/records`.
- The local fixture’s values and form controls were synthetic: project, phone, relocation checkbox, internship/co-op radio group, and optional text field.
- Browser observations were made in Edge’s actual extension side panel and the live form DOM. A Playwright observer was attached to the headed Edge page and available service worker after the fixture restart; its captured console/page-error event arrays were empty. The UI briefly showed “Could not establish connection. Receiving end does not exist.” when Fill & Validate was clicked just after reloading the form and before rescanning. Rescanning succeeded and cleared that transient message.
- Evidence files: [qa-003-retest-observations.json](./qa-003-retest-observations.json), [qa-003-retest-after-fill-form.png](./qa-003-retest-after-fill-form.png), and [qa-003-retest-final-form.png](./qa-003-retest-final-form.png). The screenshots show the actual synthetic form and its DOM values; the extension-panel observations are recorded in this report and JSON log. Remediation-era panel screenshots remain in [qa-003-remediation-headed-final-ready.png](./qa-003-remediation-headed-final-ready.png) and [qa-003-remediation-headed-final-validation.png](./qa-003-remediation-headed-final-validation.png), but are not counted as new retest evidence.

## Original defect retest

| Defect / check | Result | Actual headed Edge evidence |
|---|---|---|
| Checkbox check | **PASS** | Fill & Validate set “Willing to relocate”; the live DOM reported `checked: true`, and review showed `Selected (yes)` with the proposal confirmed in page. |
| Checkbox uncheck | **PARTIAL** | Unchecked state was observed initially and review represented it as not selected. The user-directed uncheck operation after a checked state was not repeated in this retest; the remediation report records that earlier headed check/uncheck. |
| Radio selection and exclusivity | **PASS for selection** | Fill & Validate selected Co-op; live DOM showed Co-op checked and Internship unchecked. Review showed Co-op selected and Internship “Not selected.” |
| Existing values shown in review | **PASS** | Review displayed actual page value and proposed value for Project and Phone. |
| Edited prefilled value applied | **PASS** | Project was changed in the extension review input to `QA-003R approved value`; after Fill & Validate, the live page input and review both showed that exact value. |
| Actual DOM matches proposals/review | **PARTIAL** | Project, phone, checked checkbox, and selected Co-op matched. The unchecked Internship radio is represented in the task with `value: ""`, `checked: false`, while its live DOM input has `value: "internship"`, `checked: false`. This mismatch blocks submission. |
| Malformed phone rejected | **PASS** | `12-AB` left the task at `needs_user` and showed: “enter 7–15 digits, optionally starting with +; spaces, parentheses, dots, and hyphens are allowed.” No endpoint record was created. |
| Valid international phone accepted | **PASS** | `+81 3 1234 5678` passed validation and was applied/read back in the DOM and review. |

## Full workflow

| Phase | Result | Evidence |
|---|---|---|
| Detection | **PASS** | Clicked Scan application in the extension panel. It reported six detected fields using Universal browser automation for Unknown/custom. |
| Mapping | **PASS for the synthetic fields exercised** | Project, Phone, checkbox, and Co-op proposals were entered through the extension panel. Blank optional and unchecked Internship remained visible as separate fields. |
| Filling | **PASS for visible controls** | Live DOM values matched the replacement project, international phone, checked relocation checkbox, and selected Co-op radio. |
| Validation | **PASS for valid values; PASS rejection of malformed phone** | `+81 3 1234 5678` passed. `12-AB` was rejected and displayed the correction guidance. |
| Review | **PASS with a radio representation mismatch** | Review showed actual and proposed values. It showed Internship as “Not selected”; its canonical field value was empty. |
| Explicit approval | **FAIL** | The extension approval control was clicked. The extension’s explicit confirmation was accepted, but content-script preflight rejected it with “A reviewed field changed after approval.” Queue transitioned to `needs_user`; review revision was 11 and approval was absent. |
| Local submission and confirmation | **NOT REACHED** | The local endpoint had exactly **0** records. No confirmation page was observed. |

## Submission safety and queue/recovery matrix

| Scenario | Result | Evidence / limit |
|---|---|---|
| Approval after a changed reviewed field | **PARTIAL** | The approval preflight rejected the current form and no request was recorded. The rejection was caused by the unchecked-radio value contract, so this does not establish behavior for each requested post-review mutation. |
| Populate a blank field after review | **NOT VERIFIED** | Optional was populated before the final successful fill/review attempt; it was not changed after that review. |
| Change checkbox/radio after review | **NOT VERIFIED** | Choice states were verified during fill. No post-review choice mutation was attempted. |
| Change URL after review | **NOT VERIFIED** | Not attempted in this headed run. |
| Approve after cancellation | **NOT VERIFIED** | Not attempted in this headed run. |
| Duplicate approval | **NOT VERIFIED** | No successful first approval occurred; endpoint count stayed at zero. |
| Local endpoint failure | **NOT VERIFIED** | The fixture had a failure route, but it was not exercised through the extension. |
| Uncertain response | **NOT VERIFIED** | Not exercised. |
| Pause/resume and persistence | **NOT VERIFIED in this retest** | Existing remediation evidence reports preparation pause/resume and persistence. No new pause/recovery exercise was performed. |
| Service-worker restart during preparation | **NOT VERIFIED in this retest** | Existing remediation evidence reports safe recovery. No new worker restart was induced in this run. |
| No automatic submission | **PASS for this run** | Endpoint record count stayed at zero through scanning, filling, validation, review, and rejected approval. No task was automatically approved or submitted. |

## Confirmed blocker and code evidence

The persisted task snapshot recorded the unchecked Internship field as `value: ""`, `checked: false`, `elementRef: "field-4"`. The actual live form contained the corresponding radio input with `.value === "internship"` and `.checked === false`. The review UI accurately labelled it “Not selected.”

In [dom.ts](../../src/automation/dom.ts), `scanPage()` canonicalizes an unchecked radio as an empty value, while `submitPage()` compares the live control’s `.value` against `expected.value` for every field after checking choice state. Thus the unchecked radio fails the value equality check even though its checked state is unchanged. The actual worker result and persisted `needs_user` message match that code path. Fixing the reviewed-choice value contract is required before QA-003 can pass.

The transient connection message immediately after page reload is a second observed issue: the persisted task was still visible before the content script had been re-established on the reloaded document. Scanning the page recovered the connection. It did not produce an endpoint record, but this task/UI recovery path should be addressed and retested.

## Tests and verification

| Command / method | Result | Meaning |
|---|---|---|
| `npm test` | **PASS**, 6 files, 48 tests | Unit tests passed; not actual-extension E2E. |
| `npm run build` | **PASS** | Current production extension build completed. Rollup emitted two non-fatal Zod comment-annotation warnings. |
| `npm run test:browser` | **PASS** | Build plus browser smoke/current-tab regression passed with mocked Chrome APIs/injected content script; not actual-extension E2E. |
| Headed Edge, actual unpacked extension | **FAIL** | Reached approval and reproduced the unchecked-radio preflight mismatch; endpoint had zero records. |
| Mocked Chrome API tests | Separate from actual Edge result | No mock result is counted as proof of complete workflow or submission safety. |
| Source inspection | Corroborates actual failure | Explains empty unchecked-radio snapshot versus nonempty live radio `.value`. |

## Final QA-003 decision

**FAIL.** The four originally reported defects are substantially remediated in the headed browser for check/selection, review display, prefilled edit application, and phone syntax validation. However, the actual extension does not complete the workflow through local submission: the unchanged unchecked radio is rejected by preflight. The local endpoint recorded zero submissions, so no confirmation was possible. Duplicate approval, cancellation, URL mismatch, endpoint failure, uncertain response, and recovery scenarios remain unverified in actual headed E2E. The passing unit and mocked browser suites do not override this result.

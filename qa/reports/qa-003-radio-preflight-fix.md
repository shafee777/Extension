# QA-003R-FIX — Unchecked Radio Preflight Contract

**Date:** 2026-12-22  
**Decision:** **Implementation and automated checks pass; actual-extension E2E is blocked. QA-003 is not passed.**

## Root cause

The prior QA-003R headed run observed the unchanged `Internship` radio with the reviewed task snapshot `{ value: "", checked: false }` and the live DOM `{ value: "internship", checked: false }`. The exact evidence is in [qa-003-retest.md](qa-003-retest.md) and [qa-003-retest-observations.json](qa-003-retest-observations.json).

`src/automation/dom.ts` intentionally represented an unchecked choice's canonical answer as an empty string. Preflight then compared the live input's raw `.value` (`internship`) against that canonical answer. Since the value also identifies the radio option, the comparison rejected an unchanged unchecked control. The checked-state comparison was correct; the contract conflated option identity with the answer.

Before changing the implementation, the new focused DOM regressions were run against the old code. They failed because extraction had no option identity and unchanged choice snapshots were rejected by the raw-value comparison. This reproduced the reported mismatch at the DOM/preflight layer; the prior actual Edge report independently documents the same mismatch in the extension.

## Correction

Choice fields now carry three distinct pieces of state:

- `value`: canonical answer (`""` for an unchecked option, selected option value for a checked radio, and `"yes"`/the choice value for a checked checkbox).
- `checked`: whether that exact DOM option is selected.
- `optionValue`: the underlying input's DOM `.value`, retained to verify option identity.

Preflight verifies all three. An unchanged unchecked Internship radio now compares as answer `""`, checked `false`, and option identity `"internship"`. A changed selected state, checked state, or option value still rejects. Approval snapshot, field-count, element-reference, URL, task identity, and review-revision checks remain in place. A rejected preflight still moves the task to `needs_user`, clears approval, advances the review revision, and persists the change.

## Files changed

- `src/shared/domain.ts` — added optional `DetectedField.optionValue`.
- `src/automation/dom.ts` — extracts option identity and compares canonical answer, checked state, and option identity independently in preflight.
- `src/content/content-script.ts` — validates the optional option identity in message data.
- `src/background/service-worker.ts` — includes option identity in the immutable approval snapshot and uses the shared rejected-preflight transition.
- `src/application/queue.ts` — centralizes rejected-preflight state, approval clearing, and review revision advancement.
- `tests/dom.test.ts` — adds unchanged/mutated choice and reviewed-field preflight cases.
- `tests/queue.test.ts` — tests persisted rejected-preflight state and approval invalidation.
- `scripts/browser-smoke.mjs` — carries option identity in its complete submission snapshot.
- `qa/fixtures/qa-003-radio-preflight-server.mjs` — adds a loopback-only synthetic form and recorder for a future actual-extension retest. The blocked headed run did not use this fixture.
- `CURRENT_IMPLEMENTATION_STATUS.md` — records evidence and the unverified E2E status.
- `qa/reports/qa-003-radio-preflight-fix.md` — this report.

No dependency was added. No production API or provider request was made. No application was submitted.

## Regression coverage

The new and existing focused tests cover:

1. Unchanged unchecked and checked radios pass preflight.
2. A changed radio selection / individual radio checked state is rejected.
3. A changed underlying radio option value is rejected.
4. An unchanged unchecked checkbox passes; changing its checked state is rejected.
5. Changed text, email, telephone, and select values are rejected.
6. A blank reviewed field populated after review is rejected.
7. Removed, replaced, and additional reviewed fields are rejected.
8. Radio mutual exclusivity remains correct after filling.
9. Rejected preflight clears approval, moves the task to `needs_user`, advances the review revision, and persists that task state.

## Verification results

| Command | Result | Evidence type |
|---|---|---|
| `npx vitest run tests/dom.test.ts tests/queue.test.ts` | **PASS**, 38 tests / 2 files | Unit tests |
| `npm test` | **PASS**, 58 tests / 6 files | Unit tests |
| `npm run build` | **PASS**; two non-fatal Rollup warnings about installed Zod comment annotations | Build |
| `npm run test:browser` | **PASS** | Mocked Chrome API and injected-content browser smoke; not actual-extension E2E |
| `node scripts/installed-extension-smoke.mjs` | **PASS** | Actual unpacked MV3 worker and extension UI load in the script's Chromium session; not full workflow E2E |
| `node scripts/qa-001-pause-regression.mjs` | **PASS** | Actual unpacked extension queue pause/resume regression in its isolated browser session |
| Fresh headed Edge application workflow | **BLOCKED before launch** | No current run evidence |

## Actual headed-browser outcome

The isolated headed Edge session used by the earlier QA run was no longer present. The only Edge window returned by the computer-use inventory was the user's regular profile, so it was left untouched. A launch was attempted with a new temporary profile, the current `dist` extension, and the loopback fixture. The execution environment rejected the `Start-Process` action and returned **“blocked by policy”** before Edge started. I did not retry through another launch path.

Consequently, this run did **not** complete Scan → Mapping → Fill & Validate → Review → Approval. It did not observe an endpoint count before approval, an approval rejection after radio mutation, a successful POST, or the confirmation result. No new headed screenshot or endpoint record evidence exists. The earlier screenshots and observations document the old defect only; they are not proof of the fix:

- [Prior failed retest form screenshot](qa-003-retest-final-form.png)
- [Prior failed retest observations](qa-003-retest-observations.json)

The fixture is available at [qa-003-radio-preflight-server.mjs](../fixtures/qa-003-radio-preflight-server.mjs), but its server was stopped without a browser session. Its recorder was not used as E2E evidence.

## Separate reload/connection observation

The prior QA-003R report observed `Could not establish connection. Receiving end does not exist.` after reloading the fixture while a persisted task remained visible. Source inspection supports the documented lifecycle cause: the extension injects `content.js` in `startScan()` through `chrome.scripting.executeScript`; a page reload creates a new document without that dynamically injected listener. The persisted queue task remains available, but Fill & Validate sends `FILL` to the reloaded tab before a new Scan has injected the content script. The UI catches the failed message and asks the user to rescan. Scanning injects the content script again and the prior report observed recovery.

This is a separate connection-lifecycle issue. It was not changed here, and this session could not freshly reproduce it because the headed browser launch was blocked. The source explanation is verified; fresh browser reproduction/recovery remains unverified for this run.

## Final status

The source correction and automated regressions demonstrate that an unchanged unchecked radio passes preflight while meaningful choice and field mutations remain rejected. The complete acceptance criteria are **not met** until a fresh actual headed-extension run confirms the local endpoint has zero records before explicit approval, exactly one record after approval, visible success confirmation, and rejection/no record for a post-review radio mutation.

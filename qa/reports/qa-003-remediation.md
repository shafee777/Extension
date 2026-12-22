# QA-003 Remediation

**Date:** 2026-12-22  
**Implementation scope:** Four defects from QA-003. No unrelated product work, dependency additions, external API calls, or real application submissions.

## Summary

All four reported defects were addressed in code and regression tests. The final unpacked MV3 extension build was exercised in headed Edge against an isolated local synthetic form. Explicit replacement of a prefilled project field reached the page and was read back; checkbox state could be checked and unchecked; radio selection changed exclusively; and review displayed actual and proposed values distinctly. Invalid phone syntax blocked readiness. A page value changed after review was rejected by submission preflight, returned the task to `needs_user`, cleared approval, and created no local submission record.

This report records the remediation evidence. It does not claim broad ATS or live-site readiness. Resume file bytes and real framework-controlled forms remain outside this local fixture verification.

## Root causes and fixes

### 1. Checkbox and radio fields

`fillPage` previously returned early for any control whose `.value` was nonempty before reaching checkbox/radio handling. HTML choice controls have a nonempty value attribute even when unchecked, so their `checked` state was never set.

Choice controls now run before that generic guard. Checkbox proposals support checked and unchecked synonyms. Radio proposals select the matching option and rely on native radio-group exclusivity; no proposal means the current selection is preserved. Existing nonempty text/select values remain protected unless a caller explicitly sets `replace: true`. Unsupported values are reported as failed; stale references and file controls are skipped. Read-back scans include the actual checked state.

### 2. Review values

The review editor previously used a blank fallback for detected page values unless a field status was `filled`. The editor now initializes from `mappedValue ?? value`; a truly blank value remains visibly `(blank)`. The review also labels the latest observed page value and any proposed mapped value separately, and marks proposals as applied only after a fresh scan confirms them.

### 3. DOM, review, and submission contract

The canonical contract is:

- `DetectedField.value`: latest value read from the page DOM.
- `DetectedField.mappedValue`: proposed user/profile value; it is not evidence of a successful fill.
- `DetectedField.checked`: latest observed checked state for a checkbox/radio field.
- `status: filled`: used for a proposal only after a fresh scan confirms that the page matches it.
- Review revision: incremented on edits and fill/validation; approval is cleared on edits and rejected preflight.

“Fill and validate” explicitly sends each proposal with `replace: true`, then scans the page and validates the read-back. A proposal that failed or does not match actual DOM state prevents `ready_for_review`. This makes a user edit an explicit replacement action while preserving page values when no replacement is proposed.

At approval, the worker still verifies extension UI sender, task ID, tab ID, exact URL, and current review revision. It sends a snapshot for **every** reviewed field, including blank values, plus checked state. The content script verifies snapshot field count, every element reference, value, and choice state against the live page before calling `requestSubmit`. Any mismatch returns a reason; the worker transitions from `submitting` to `needs_user`, advances the review revision, clears approval, and persists that change. It never substitutes `mappedValue` for a stale live value at submission.

### 4. Telephone validation

Native `type=tel` validity is not a format validator. The implementation now checks a deliberately broad syntax policy without a new dependency or automatic normalization: 7–15 digits, optional leading `+`, and spaces, parentheses, dots, or hyphens. Empty optional phone fields remain valid; required empty fields remain invalid through native required validation. The user can edit the original string, and a clear correction message identifies the allowed syntax.

This policy does not infer a country, verify national numbering-plan rules, prove assignment or reachability, or detect all region-specific extensions. A stricter policy should be explicitly configurable before it is adopted.

## Files changed

- `src/automation/dom.ts` — choice-first filling, explicit replacement, checked-state extraction, read-back preflight, broad phone syntax validation.
- `src/shared/domain.ts` — canonical optional checked-state field.
- `src/content/content-script.ts` — validates replacement and approval snapshot fields.
- `src/ui/main.tsx` — sends explicit replacement proposals, blocks readiness on failed read-back, displays actual/proposed values, preserves visible existing values.
- `src/background/service-worker.ts` — snapshots all fields for approval and invalidates approval after a rejected preflight.
- `src/application/queue.ts` — adds the guarded `submitting → needs_user` recovery transition.
- `tests/dom.test.ts` — choice, replacement/read-back, mismatch, blank-field, and phone regressions.
- `tests/queue.test.ts` — revision invalidation and rejected preflight state regressions.
- `scripts/browser-smoke.mjs` — review rendering/proposal assertion and canonical complete submit snapshot.
- `UNIVERSAL_AUTOMATION_SPECIFICATION.md` — records phone policy and value-source contract.
- `DECISIONS_AND_ASSUMPTIONS.md` — records phone policy limitation.
- `CURRENT_IMPLEMENTATION_STATUS.md` — updated implementation status.
- `qa/reports/qa-003-remediation.md` and the headed Edge screenshots below.

No dependencies were installed or added.

## Regression coverage

`tests/dom.test.ts` now covers:

- Checking and unchecking a checkbox with explicit replacement; preserving it when replacement is absent.
- Radio selection and mutual exclusivity; preserving the existing selection absent a replacement.
- Accurate choice read-back and unsupported choice values.
- Existing and blank phone values, valid international examples (`+1`, `+44`, `+81`, and a national-format example), malformed and too-short examples, and required phone behavior.
- Changed DOM value, newly populated blank reviewed field, changed checkbox/radio state, and changed field count rejected before `requestSubmit`.

`tests/queue.test.ts` covers edit revision invalidation, approval clearing, and the rejected-preflight route to `needs_user`.

`scripts/browser-smoke.mjs` exercises the actual UI component logic with mocked Chrome APIs and verifies existing-value visibility and “not yet confirmed” proposal state. It also builds a complete canonical snapshot for its isolated content-script submission smoke test.

## Verification results

| Command | Result |
|---|---|
| `npx vitest run tests/dom.test.ts tests/queue.test.ts` | **PASS**, 28 tests in 2 files |
| `npm test` | **PASS**, 48 tests in 6 files |
| `npm run build` | **PASS**. Two non-fatal Rollup warnings concern comment annotations in installed Zod files. |
| `npm run test:browser` | **PASS**. Current-tab regression and browser smoke passed; harness uses mocked Chrome APIs and injected content script. |
| `node scripts/installed-extension-smoke.mjs` | **PASS**, actual unpacked MV3 worker and UI loaded in Chromium. |
| `node scripts/qa-001-pause-regression.mjs` | **PASS**, pause/resume, persisted state and no browser errors. |

## Headed Edge evidence

The final built unpacked extension was loaded in Edge 159.0.4402.72 using a fresh isolated profile and a local-only synthetic HTTP form. The extension requested and received permission for the loopback fixture host. No AI provider was used and no application submit was approved or sent in this remediation run.

- [`qa-003-remediation-headed-final-ready.png`](qa-003-remediation-headed-final-ready.png): task displayed `ready for review`; the page and review showed the same replacement project, international phone, checked relocation box, and selected Co-op radio. Queue had one task; local record count was zero.
- [`qa-003-remediation-headed-form-after-fill.png`](qa-003-remediation-headed-form-after-fill.png): initial headed run after fill showed actual DOM values and checked state aligned with mapped values.
- [`qa-003-remediation-headed-final-validation.png`](qa-003-remediation-headed-final-validation.png): invalid `12-AB` phone was associated with Phone and left the task at `needs_user` with the correction message.
- [`qa-003-remediation-headed-form-preflight-mismatch.png`](qa-003-remediation-headed-form-preflight-mismatch.png): page had a blank optional field populated after review; approval preflight rejected it. Persisted queue returned to `needs_user`, revision advanced, and local submission records remained empty.

The final headed session inspected text and state through Edge accessibility views and the extension storage. No uncaught browser error was observed during these interactions. The earlier headed run did not have continuous service-worker console instrumentation; no claim is made about unobserved worker errors outside the captured session observations.

## Remaining limitations

- The phone check is syntax-only, broad by design, and not a substitute for country-specific numbering metadata or reachability verification.
- File inputs remain manual browser-picker operations. Local fixture JSON serialization did not prove file bytes reach a submission endpoint.
- The headed fixture is a native HTML form, so this run does not establish behavior for every React-controlled field, custom dropdown, cross-origin iframe, or ATS implementation.
- Duplicate approval races, endpoint failure/uncertain response, and live-site behavior were not part of this four-defect remediation verification.
- Final approval was deliberately not completed in the headed remediation session; no synthetic submission record was created.

**Remediation status:** the four QA-003 defects are addressed and the required local verification commands passed. QA-003 should be re-run as a complete end-to-end milestone before its overall status is changed; QA-004, QA-005, and QA-006 remain separate.

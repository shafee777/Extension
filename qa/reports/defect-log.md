# Browser QA Defect Log

**Current disposition:** QA-001 is resolved and its original browser reproduction now passes the regression test described below. The source-backed safety risks remain separate and were not changed by this fix.

## QA-001 — Pause action throws for a ready-for-review task

**Status: RESOLVED (2026-12-21).**

- **Severity:** P2 — queue control does not work; no submission safety bypass observed.
- **Feature/module:** Application queue state transition and queue UI.
- **Test case:** I4; also surfaced by A12/A15.
- **Browser/environment:** Windows workspace, Playwright 1.66.1, Chromium 161.0.8219.4; isolated unpacked extension profile.
- **Preconditions:** A synthetic task with `state: "ready_for_review"` was placed in the isolated extension's local queue. No real application, candidate data, or provider was involved.
- **Reproduction:**
  1. Open the extension Queue section.
  2. Observe the ready-for-review task with a visible **Pause** button.
  3. Click **Pause**.
- **Expected:** The action pauses safely, or the control is disabled/hidden if pausing a ready review is not supported.
- **Actual:** The state remains `ready_for_review`. Chromium records the uncaught error `Invalid application task transition: ready_for_review → paused`.
- **Evidence:** [`screenshots/queue-ready-pause.png`](screenshots/queue-ready-pause.png); `browser-session-evidence.json` check I4 and `consoleErrors`.
- **Console error:** `extension: Invalid application task transition: ready_for_review → paused`.
- **Storage evidence:** `applicationQueue[0].state` remained `ready_for_review` after the click.
- **Likely affected component (source-backed):** `src/application/queue.ts` does not list `paused` in `ready_for_review` transitions, while `src/ui/main.tsx` renders Pause for any nonterminal/non-submitting state, including ready-for-review. This is a confirmed mismatch; it is not a claim about a deeper root cause.
- **Frequency:** 1/1 direct reproductions; deterministic by the transition table.
- **Original recommended correction:** Define and test ready-for-review pause semantics; keep controls aligned with transitions and add a browser regression assertion. Resolved using option B below.

### Resolution and verification

The documented queue workflow says pause/resume applies to preparation. `ready_for_review` is complete preparation and its state machine intentionally has no transition to `paused`, so the fix follows option B: the UI now derives Pause, Resume, and Cancel visibility from `canTransition`. The state machine was not weakened. Queue actions now re-read the stored task, call `transitionTask`, persist the result, then refresh UI state; caught failures produce an in-product notice instead of an uncaught page error.

Verification passed with `node scripts/qa-001-pause-regression.mjs` in Chromium 161.0.8219.4. The actual unpacked extension UI showed no Pause for ready-for-review, retained Cancel, paused and persisted a mapping task, showed Resume with no submission action, retained paused state after extension UI reload, and resumed to persisted/displayed mapping. No console/page errors occurred. Evidence: [`screenshots/qa-001-ready-no-pause.png`](screenshots/qa-001-ready-no-pause.png) and [`screenshots/qa-001-fixed.png`](screenshots/qa-001-fixed.png). Unit coverage: [`../../tests/queue.test.ts`](../../tests/queue.test.ts).

## Source-backed safety risks not reproduced in browser

These are not counted as observed runtime defects because actual page scanning was blocked by the optional permission flow.

1. **Review snapshot can omit changes:** content mutation signature omits field values and select-option state; worker sends only nonempty expected field values to submit. A blank-to-filled optional control can therefore escape the current submit comparison. Evidence: `src/content/content-script.ts:30-42`, `src/background/service-worker.ts:48-50`, `src/automation/dom.ts:111-120`. Recommended priority: P1; fail closed against a complete snapshot.
2. **Queue writes can race:** whole-array queue reads/writes have no serialization or compare-and-swap. Evidence: `src/persistence/store.ts:31-32`. Recommended priority: P2 before multi-surface use.
3. **Provider keys are unencrypted locally:** the UI and project status disclose `chrome.storage.local` is not encrypted. Evidence: `src/shared/domain.ts:35-37`, `src/persistence/store.ts:33-38`. No key was entered in QA; no key exposure was observed.


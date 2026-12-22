# QA-002 Follow-up — Stale Current Tab State

**Status: PASS** for the reported stale-summary defect in the local Chromium browser regression. The fix is limited to active-tab refresh and task-to-tab association; queue contents are preserved.

## Root cause

The side panel refreshed its active tab only on `tabs.onActivated` and storage changes. Navigation in the same tab did not cause a refresh, leaving the old tab title and URL in React state. Separately, the preparation task selector matched by `tabId` alone, so even after a refresh it could show a task created for a different URL in that tab.

## Fix

- Refresh tab state on tab activation, tab updates (including URL/title updates), tab removal, and browser-window focus changes.
- Show task preparation details only when both the active tab ID and exact active URL match the saved task.
- Keep existing queue records intact. Returning to the exact scanned URL displays its original task instead of creating or duplicating one.
- No permissions, dependencies, ATS behavior, automation behavior, or queue transition logic changed.

## Files changed

- `src/ui/main.tsx` — added tab/window refresh listeners and switched Current Tab task selection to exact tab ID plus URL matching.
- `src/ui/current-tab.ts` — added the small task-association helper.
- `tests/current-tab.test.ts` — six focused tests for inaccessible and unsupported navigation, two-tab switching, return navigation, SPA URL changes, and queue preservation.
- `scripts/browser-smoke.mjs` — added browser UI regression scenarios driven by mocked Chrome tab events, plus UI error collection.
- `CURRENT_IMPLEMENTATION_STATUS.md` — recorded QA-002 fix and updated verification counts.

## Verification results

- `npx vitest run tests/current-tab.test.ts` — **PASS**, 1 file / 6 tests.
- `npm test` — **PASS**, 6 files / 37 tests.
- `npm run build` — **PASS**. Vite reported existing annotation warnings from `zod`; build completed successfully.
- `npm run test:browser` — **PASS**. Current-tab browser regression and existing universal/Greenhouse, fill, validation, dynamic-change, submission-gate, and CAPTCHA checks passed.
- `node scripts/installed-extension-smoke.mjs` — **PASS**, unpacked MV3 extension loaded and UI rendered.
- `node scripts/qa-001-pause-regression.mjs` — **PASS**, pause/resume behavior remains intact with no browser console or page errors.

The current-tab browser regression checked: post-scan task state on the scanned tab; switching to a second tab; navigating the original tab to `edge://settings`; changing the URL through a simulated SPA update; returning to the exact scanned URL; and verifying the stored queue remained byte-for-byte equivalent by JSON serialization. No page errors or console errors were observed in that UI run.

## Browser evidence

- [Cleared Current Tab screenshot](qa/reports/screenshots/qa-002-stale-tab-cleared.png) — shows the inaccessible internal page as the active page with the old preparation card absent.
- Browser smoke terminal evidence: `Current-tab regression passed: tab switch, inaccessible/unsupported navigation, SPA URL change, return to scanned page, queue unchanged.`

The regression uses the built React extension UI in Chromium with mocked Chrome tab and storage APIs. The installed-extension smoke separately verifies the real unpacked MV3 extension starts and renders. This follow-up did not repeat the interactive Edge optional-permission prompt test.

## Remaining behavior

Task details return only when the active URL exactly matches the task URL. If a site changes a query string or fragment during SPA navigation, the prior task is hidden until the original URL is restored; this avoids showing stale fields on a potentially different application step. Queue records are retained.

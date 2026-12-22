# QA-002 — Interactive Edge Permission Verification

**Result:** Permission grant/denial behavior passed in headed Microsoft Edge against the local fixture. Overall readiness for full E2E: **ready with one UI-state issue to resolve or explicitly accept**.

## Scope and environment

- Browser: Microsoft Edge, headed, isolated QA launch; the browser unexpectedly opened a Personal profile signed in to an account. No account data was used for the test, and screenshots containing the account view were not retained.
- Extension: unpacked `dist` build, version 0.1.0, ID `afadmimfenmhadaefpemkhgpmbjddlin`, enabled.
- Fixture: `http://127.0.0.1:8765/application.html`, synthetic local form. No real ATS, production endpoint, AI provider, or application submission was used.
- The test was run in Edge per the user’s instruction, instead of Chrome.

## Scenario results

| Scenario | Result | Observed behavior |
|---|---|---|
| 1. Initial permission request and grant | **PASS** | With the extension’s optional host access absent, clicking **Scan application** displayed Edge’s native additional-permission prompt for `127.0.0.1`. After granting, the scan completed and the side panel reported 4 detected fields, Universal browser automation, and ATS classification `Unknown/custom`. No form fill or submission occurred. The queue showed one task. The prompt was observed live but not retained as an image; the post-scan UI is captured in `scenario-1-scan-result.png`. |
| 2. Permission denied | **PASS** | After returning site access to click-to-allow and refreshing, Scan showed the native permission prompt. Denying it displayed `Site access was not granted.` The Scan action remained available; the queue stayed at one existing task and no new scan result/task was created. Evidence: `scenario-2-permission-deny-prompt.png`, `scenario-2-denied-result.png`. |
| 3. Permission already granted | **PASS** | Granting permission again allowed scanning. A subsequent Scan with the permission already granted completed without another prompt. The UI still showed 4 fields and `Unknown/custom`; queue count stayed at one. Evidence: `scenario-3-already-granted-no-prompt.png`. |
| 4. Unsupported/inaccessible page | **PASS, with UI limitation** | On an Edge internal `edge://` page, clicking Scan produced the explicit error `Cannot access chrome:// and edge:// URLs`; it did not create another task. The panel remained usable. However, the Current Tab summary continued displaying details from the prior fixture scan, so the page summary can be stale after navigation. This is a confirmed UX defect, though the scan action itself was safely rejected. No screenshot was retained because the browser page exposed unrelated signed-in profile information. |

## Console and service-worker observations

The extension service-worker DevTools console showed **0 messages** and **No issues** after the scenarios. The worker was inactive after idle, which is normal; opening its inspector did not show an error. The fixture page’s DevTools console was not separately inspected, so this report makes no claim that it was clean. No uncaught extension UI error was observed during the tested flows.

## Confirmed defects and limitations

1. **Stale Current Tab summary after internal-page navigation (confirmed):** the extension retains the prior fixture title, URL, classification, and preparation fields even while the active tab is an inaccessible Edge internal page. Clicking Scan returns the correct access error and does not enqueue a new task. The summary should be cleared or marked as belonging to the previously scanned tab before broader E2E coverage.
2. **Permission-prompt capture gap:** the initial grant prompt was observed but not saved. The denial prompt image is retained and shows the same host-permission prompt. No grant prompt screenshot is available as evidence.
3. **Environment limitation:** Edge used a signed-in Personal profile despite the isolated launch. Screenshots of browser chrome/profile content were excluded to avoid retaining unrelated account information.

## Evidence files

All retained screenshots are under `qa/reports/qa-002-evidence/`:

- `scenario-1-scan-result.png` — granted scan result, detected fields and classification.
- `scenario-2-permission-deny-prompt.png` — native permission prompt before denial.
- `scenario-2-denied-result.png` — denial explanation and unchanged queue count.
- `scenario-3-already-granted-no-prompt.png` — successful repeated scan with permission already granted.

## Readiness

The optional host-permission prompt, grant, denial, retry after denial, already-granted scan, and internal-URL rejection are verified in Edge. The workflow is **ready for controlled local-fixture E2E testing**, with the stale Current Tab summary tracked as a UI issue. This is not a Chrome-specific verification, and the fixture page console was not separately checked.

No source files, configuration, or dependencies were changed for this QA run.

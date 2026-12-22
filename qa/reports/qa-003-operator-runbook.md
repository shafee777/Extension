# QA-003 Operator-Assisted E2E Runbook

**Purpose:** Manually verify the unchecked-radio preflight correction in the unpacked MV3 extension. This runbook does not report a test result. QA-003 remains unpassed until an operator captures the actual headed-browser evidence below.

## Browser and extension setup

1. Manually open Microsoft Edge or Google Chrome. From the profile menu, add a new profile named `QA-003 Isolated`; continue without signing in or enabling sync. Use the new profile's own window and confirm its profile indicator says `QA-003 Isolated`. Do not use the Personal/work profile.
2. In that isolated window, open `edge://extensions` or `chrome://extensions` and enable **Developer mode**.
3. Choose **Load unpacked** and select:

   `C:\Users\shafe\Desktop\Projects\extension\dist`

   Confirm the extension shown is **Intern Tracker AI Apply**, version **0.1.0**. Pin it to the toolbar if needed. Do not modify the extension or its configuration.
4. The declared API permissions are `storage`, `sidePanel`, `scripting`, `activeTab`, and `tabs`. The optional host permission needed for this fixture is `http://127.0.0.1/*`. On the first **Scan application** action, grant that loopback permission if the browser asks. Do not grant provider access or enter an API key.
5. Open the extension action popup on the fixture tab. The popup and side panel use the same UI. Click **Open side panel** in the popup footer to keep the application task visible beside the fixture page.

The repository has no root-level `manifest.json`; the source manifest is `public/manifest.json`. Its permissions and version match the generated `dist/manifest.json` inspected for this runbook.

## Start, verify and reset the fixture

From the project directory, the fixture startup command is:

```powershell
node qa/fixtures/qa-003-radio-preflight-server.mjs
```

The server binds to `127.0.0.1:57580` and prints:

```text
QA-003 radio fixture: http://127.0.0.1:57580/application
```

Open `http://127.0.0.1:57580/application` in the isolated browser. The page should show the application form with Project initially set to `Existing project`, Phone initially set to `+1 555 234 5678`, an unchecked relocation checkbox, two unchecked radio options, and a blank Optional field.

The recorder is an in-memory array. Open `http://127.0.0.1:57580/records` to inspect it; it should return `[]` in a newly started fixture process. Each successful `POST /submit` adds one object containing `at`, `contentType`, and `bodyBytes`. The response does not include form field values. There is **no reset route**. To reset the recorder, stop the terminal process with Ctrl+C and run the startup command again; verify `/records` returns `[]`. Do not kill an unidentified process if the port is already occupied; stop and resolve that environment issue first.

For endpoint checks during the scenarios, keep the form open in the application tab and inspect `/records` in a second window in the same isolated profile. Return to the original application tab before using the extension panel. This avoids replacing the active application page with the recorder view.

## Read-only evidence tools

### Live form DOM

Use the browser's DevTools on the **fixture page** and run this read-only expression in its Console:

```js
Array.from(document.querySelectorAll('#application_form input')).map(({ id, name, type, value, checked }) => ({ id, name, type, value, checked }))
```

Capture the output. After filling, it must show the Project and Phone values below, `relocate.checked === true`, `internship.checked === false`, `coop.checked === true`, and an empty Optional value. The radio `.value` properties remain `internship` and `co-op`; the `checked` properties show selection.

### Persisted queue state and revision

In another tab, open the extension details through `edge://extensions` or `chrome://extensions`, then click the extension's **service worker** inspect link. In that service worker DevTools Console, run:

```js
await chrome.storage.local.get('applicationQueue')
```

Find the task for `http://127.0.0.1:57580/application`. Capture its `id`, `tabId`, `url`, `state`, `reviewRevision`, `approvedRevision`, and choice fields (`value`, `checked`, `optionValue`). Return to the original application window after inspecting. For Scenario B, record the review revision as `R` before mutation, then verify the rejected preflight produces `reviewRevision === R + 1` and `approvedRevision === undefined`.

## Scenario A — Unchanged form passes and submits once

1. Start with a fresh fixture process and verify `/records` is `[]`.
2. With the application page active and the extension side panel open, click **Scan application**. Grant only the loopback site permission if prompted. Confirm the panel shows the current fixture tab and a detected application task. The fixture is not a named ATS, so the task should use the universal browser automation path.
3. In the extension task panel, enter these proposals:

   - **Project:** `QA-003 operator project`
   - **Phone:** `+81 3 1234 5678`
   - **Willing to relocate:** `yes`
   - **Co-op:** `co-op`
   - **Internship:** leave blank/unselected
   - **Optional:** leave blank

   The task panel renders choice mappings as editable values. Leave the Internship mapping empty; selecting Co-op in the live form must leave Internship unchecked.
4. Click **Fill and validate**. Wait for the task to display **ready for review**. Capture a screenshot of the page and extension panel together. Inspect the live DOM expression above and verify the values and checked states. In the panel, check **Actual page value** and **Proposed value** for Project, Phone, relocation and Co-op; Internship should read **Not selected**. The optional page value should remain blank.
5. Inspect the persisted task and capture the task ID, URL, `state: ready_for_review`, revision `R`, and the radio snapshot: Internship `value: ""`, `checked: false`, `optionValue: "internship"`; Co-op `value: "co-op"`, `checked: true`, `optionValue: "co-op"`.
6. Open `/records` in the second window and capture the empty array. The count must be exactly **0** before approval. Return to the application window.
7. In the extension panel, click **Review complete · Submit this application**. Read the browser confirmation and accept it only after confirming it is the local `127.0.0.1` fixture. No form submission should occur before this explicit approval.
8. Verify the extension accepts the unchanged form, the fixture page displays **Thank you for applying**, and the task reaches `confirmation_observed`. Capture a screenshot of the visible confirmation and panel.
9. Inspect `/records` again in the second window. It must contain exactly **one** record with nonzero `bodyBytes`. Capture the JSON response or screenshot; do not infer the count from the success page alone.

Suggested evidence names under `qa/reports/screenshots/`:

- `qa-003-final-a-filled-review.png`
- `qa-003-final-a-records-zero.png`
- `qa-003-final-a-confirmation.png`
- `qa-003-final-a-records-one.png`

## Scenario B — Post-review radio mutation is rejected

Keep the same fixture process so its recorder remains at one record. Create a separate task in the same application tab:

1. Reload the application URL. Scan again. The earlier completed task remains in queue; the new scan should create a new task ID. If the page has reloaded and the old task is visible before rescanning, you may first click **Fill and validate** once to observe the separate connection-lifecycle behavior below, then click **Scan application** to inject the content script and create the new task.
2. Enter the same values as Scenario A, leaving Internship and Optional blank. Click **Fill and validate**. Verify the live form has Co-op checked and Internship unchecked; confirm the panel reaches **ready for review**.
3. Capture the new task ID, current review revision `R`, and `approvedRevision: undefined` from extension storage. Capture the review panel and current live DOM.
4. Before approval, click the **Internship** radio or its label directly on the fixture page. The live DOM must now show Internship checked and Co-op unchecked. Capture the DOM output and screenshot while the review panel still reflects the prior reviewed values.
5. Click **Review complete · Submit this application** and accept the confirmation for the loopback fixture. The attempt must be rejected by preflight. The panel should show **needs user** and the rejection message; the persisted task must have the same task ID, state `needs_user`, `reviewRevision: R + 1`, and `approvedRevision: undefined`.
6. Inspect `/records` again. The count must remain **1**; there must be no second POST. Capture the JSON response or screenshot and the persisted queue result.

Suggested evidence names under `qa/reports/screenshots/`:

- `qa-003-final-b-review-before-mutation.png`
- `qa-003-final-b-radio-mutated.png`
- `qa-003-final-b-preflight-rejected.png`
- `qa-003-final-b-records-unchanged.png`

## Reload/connection observation

Keep this separate from the radio-preflight result. After a fixture reload and before rescanning, note whether **Fill and validate** displays `Could not establish connection. Receiving end does not exist.` Record the visible message and unchanged endpoint count. Then click **Scan application** and verify scanning/filling communication resumes. Record “not reproduced” if the message does not appear. Do not use this observation as a submission or radio-test result.

## Evidence checklist and interpretation

For both scenarios, include actual browser name/version, isolated profile name, extension version `0.1.0`, fixture URL, task ID, task state and revision, live DOM output, extension-panel screenshots, and `/records` JSON/count. Scenario A requires count 0 before explicit approval and exactly 1 after it, plus visible fixture confirmation. Scenario B requires a separate task, changed radio state after review, rejection to `needs_user`, approval cleared, revision advanced by one, and record count unchanged at 1.

If any step fails, preserve the evidence and report the actual result. Do not retry the approval after a mutation until the current task/revision has been recorded. Do not mark QA-003 passed unless both scenarios satisfy every required observation.

## Browser attachment and existing scripts

No authorized attach mechanism is available in the current environment. The computer-use tool can select a browser only when its inventory exposes one; the previous inventory had no usable browser and reported local browser access unavailable. The available JavaScript tool does not expose a pre-authorized browser endpoint. The operator must perform the browser steps manually in the isolated profile; this chat cannot attach to that user-launched browser in the current session.

The existing commands are not substitutes for the manual E2E:

- `npm run test:browser` runs `scripts/browser-smoke.mjs`, which mocks Chrome APIs and injects the content script.
- `node scripts/installed-extension-smoke.mjs` loads the extension UI in Playwright Chromium with `--headless=new`; it does not run the form submission scenarios.
- `node scripts/qa-001-pause-regression.mjs` checks queue pause/resume state in Playwright Chromium with `--headless=new`; it does not run this fixture workflow.

## Cleanup

After all evidence is captured, stop only the fixture process started for this run with Ctrl+C. Verify the fixture window/process has exited. Close the `QA-003 Isolated` browser window and its DevTools. Leave the user's regular browser profile untouched. If the operator wants another run from a zero-count baseline, restart the fixture process and verify `/records` returns `[]` before beginning.

## Repository facts used

- Fixture startup, bind address/port, routes, response and in-memory reset behavior: `qa/fixtures/qa-003-radio-preflight-server.mjs`.
- API and optional loopback host permissions: `public/manifest.json` and generated `dist/manifest.json`.
- Scan permission request and task-panel control text: `src/ui/main.tsx`.
- Approval snapshot, task transition, preflight and confirmation state: `src/background/service-worker.ts`, `src/application/queue.ts`, and `src/automation/dom.ts`.
- Existing automated smoke scope: `scripts/browser-smoke.mjs`, `scripts/installed-extension-smoke.mjs`, and `scripts/qa-001-pause-regression.mjs`.

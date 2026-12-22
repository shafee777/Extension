# Post-Implementation Gap Audit — E0–E11

**Audit date:** 2026-12-21  
**Scope:** Read-only source and test review of this extension, plus read-only inspection of neighboring `Intern_Tracker` API source for the requested integration comparison. No source, configuration, or dependency files were changed. No tests, builds, provider requests, website submissions, or backend calls were run during this audit. Test results below are source/status-report claims or test coverage observed in files, not new executions.

## Executive assessment

The extension has a useful local foundation: native form scanning and filling, one Greenhouse adapter, persistent per-tab task records, local profile/answer storage, provider wrappers, and a per-task submit approval path. The source does **not** implement the full approved breadth implied by “E0–E11”: queue scheduling/concurrency, broad browser automation, multi-platform adapters, and backend synchronization remain incomplete. The highest-priority correctness concern is review freshness: some page changes do not alter the observer signature, and blank reviewed fields are omitted from the submit-time comparison. The highest-priority security concern is plaintext provider secrets in extension local storage, compounded by broad optional host access.

“Verified” below means directly supported by inspected source or test code. “Recommendation” means proposed work, not current behavior.

## 1. Verified existing functionality

| Area | Verified facts and evidence |
|---|---|
| Queue/task records | Multiple `ApplicationTask` records are supported, with per-task tab, URL, state, field list, timestamps, review revision, approval revision, message, and outcome ([`src/shared/domain.ts:30-34`](src/shared/domain.ts)). Tasks persist in `chrome.storage.local` ([`src/persistence/store.ts:4,31-32`](src/persistence/store.ts)). |
| Queue state and recovery | A transition table constrains task state changes and approval requires `ready_for_review`, matching revision, and no prior approval ([`src/application/queue.ts:3-18`](src/application/queue.ts)). Worker startup changes interrupted preparation to `needs_user` and interrupted submission to `submission_uncertain`; closing a tracked tab similarly marks the task for user attention ([`src/background/service-worker.ts:74-90`](src/background/service-worker.ts)). |
| No automatic submission | The visible approval flow asks for a per-application confirmation ([`src/ui/main.tsx:97-103`](src/ui/main.tsx)). The worker checks task ID, tab ID, review revision, and current tab URL before dispatch ([`src/background/service-worker.ts:37-50`](src/background/service-worker.ts)). The page-side action stops for CAPTCHA/password, compares nonempty expected values, checks native form validity, requires an enabled submit button, and uses `requestSubmit` ([`src/automation/dom.ts:106-121`](src/automation/dom.ts)). The worker records confirmation only when matching text is observed; otherwise it records uncertainty ([`src/background/service-worker.ts:55-69`](src/background/service-worker.ts)). |
| Universal native controls | The engine selects visible, enabled native inputs, textareas, and selects; it extracts labels/options and maps refs ([`src/automation/dom.ts:7-23,31-59`](src/automation/dom.ts)). Filling refuses already-populated fields and file inputs, uses the native value setter for text controls, dispatches input/change events, and maps selects by exact option value/text ([`src/automation/dom.ts:80-100`](src/automation/dom.ts)). Native validity is checked ([`src/automation/dom.ts:102-105`](src/automation/dom.ts)). |
| Dynamic form signal | A content-script `MutationObserver` debounces DOM mutations and compares a signature of field ref, type, required flag, and label before notifying the worker ([`src/content/content-script.ts:28-43`](src/content/content-script.ts)). |
| ATS registry | Only Greenhouse is in the adapter registry ([`src/ats/registry.ts:1-5`](src/ats/registry.ts)). Greenhouse detection uses host/form signatures, while extraction, filling, and validation delegate to the common native engine ([`src/ats/greenhouse.ts:7-27`](src/ats/greenhouse.ts)). Lever, Workday, SmartRecruiters, and Ashby are recognized but explicitly returned as unsupported/universal fallback ([`src/ats/registry.ts:11-18`](src/ats/registry.ts)). |
| Local profile, answers, export | Profile, reusable answers, queue, and settings use local storage; export omits API key contents and includes only `apiKeyConfigured` metadata ([`src/persistence/store.ts:4-39`](src/persistence/store.ts)). Answer reuse filters for confirmed, enabled, non-sensitive, unexpired answers ([`src/application/knowledge.ts:12-17`](src/application/knowledge.ts)). |
| AI wrappers | Mock, OpenAI, Gemini, and Claude wrappers exist; worker validates request sizes and requires requests to originate from an extension URL ([`src/background/service-worker.ts:19-35`](src/background/service-worker.ts), [`src/ai/providers.ts:7-43`](src/ai/providers.ts)). Existing AI tests use mocked `fetch` responses ([`tests/ai.test.ts:14-29`](src/../tests/ai.test.ts)). |
| Observed test assets | Unit tests cover profile migration/mapping/knowledge/queue approval/DOM/provider parsing/export in four files. Browser smoke source uses local fixtures and a stubbed content bridge, including standard fields, a Greenhouse fixture, mutation notification, submit initiation, and CAPTCHA stop ([`tests/application.test.ts`](tests/application.test.ts), [`tests/dom.test.ts`](tests/dom.test.ts), [`tests/ai.test.ts`](tests/ai.test.ts), [`tests/storage.test.ts`](tests/storage.test.ts), [`scripts/browser-smoke.mjs:28-80`](scripts/browser-smoke.mjs)). Status documentation reports 23 passing tests and a loaded unpacked extension smoke run, but those runs were not repeated for this audit ([`CURRENT_IMPLEMENTATION_STATUS.md:6-10`](CURRENT_IMPLEMENTATION_STATUS.md)). |

## 2. Incomplete functionality and architectural weaknesses

### P1 — Queue is not a scheduler

**Verified facts:** UI scan creates a task for the current tab and stores it; progress is initiated from that page/UI ([`src/ui/main.tsx:34-50`](src/ui/main.tsx)). The queue view exposes per-task open/pause/resume/cancel controls, but has no concurrency setting or batch preparation scheduler ([`src/ui/main.tsx:139`](src/ui/main.tsx)). Worker startup is recovery-only, not scheduling ([`src/background/service-worker.ts:82-90`](src/background/service-worker.ts)).

**Missing:** configurable concurrency; background preparation dispatch; task leasing/ownership; actual synchronized progress updates across extension surfaces; robust pause/cancel of in-flight provider or page work; recovery tests for worker suspension, browser restart, tab navigation/closure, and concurrent panels.

**Concrete defect:** the UI offers pause for `ready_for_review`, but the transition table disallows `ready_for_review → paused` ([`src/ui/main.tsx:139`](src/ui/main.tsx), [`src/application/queue.ts:8-9`](src/application/queue.ts)). This path can throw instead of pausing.

**Architectural weakness:** `getQueue`/`saveQueue` read and rewrite the entire array with no transaction or compare-and-swap ([`src/persistence/store.ts:31-32`](src/persistence/store.ts)). Multiple extension surfaces can overwrite newer state; this is already acknowledged in status docs ([`CURRENT_IMPLEMENTATION_STATUS.md:35`](CURRENT_IMPLEMENTATION_STATUS.md)).

### P1 — Approval can miss page changes

**Verified facts:** observer signature excludes field values and select options ([`src/content/content-script.ts:30-42`](src/content/content-script.ts)). Submission compares only expected fields supplied by the worker, and the worker omits fields whose reviewed value and mapped value are both empty ([`src/background/service-worker.ts:48-50`](src/background/service-worker.ts), [`src/automation/dom.ts:111-116`](src/automation/dom.ts)).

**Risk:** a browser/site autofill or user edit that populates a field reviewed as blank is not compared at submit time; a select’s option set can change while the signature stays the same. The observer also does not observe property-only value changes. These gaps can allow a materially different application form/value set through the current revision check. Existing DOM tests cover changed nonempty values and basic mutation, but do not cover blank-to-nonempty drift, option changes, property-only edits, or task-state races.

**Recommendation:** bind approval to a complete canonical snapshot including blanks, checked state, selected option values, required/disabled/visibility status, frame/document identity, URL, and an explicit form fingerprint; re-read and compare immediately before submit. Invalidate review on relevant form mutations and reject unknown/unserializable controls. Keep “click initiated” distinct from “submission confirmed.”

### P1 — Universal browser automation is limited to single-document native forms

| Capability | Verified implementation | Gap |
|---|---|---|
| Multi-step forms | One selected form is scanned; `requestSubmit` is the only navigation/submit action ([`src/automation/dom.ts:12-23,106-121`](src/automation/dom.ts)). | No step detection, next-step orchestration, or safe step-by-step rescan/review. |
| React-controlled fields | Native prototype setter plus bubbling `input`/`change` events ([`src/automation/dom.ts:94-99`](src/automation/dom.ts)). | No React/Vue/Angular controlled-field fixture or framework-specific readback test. A successful DOM assignment is not proof the app state accepted it. |
| Dynamic changes | Debounced mutation observation for limited structural signature ([`src/content/content-script.ts:28-43`](src/content/content-script.ts)). | Values/options/selected state are omitted; signature can miss relevant changes. |
| Custom dropdowns | Only native `select` is supported ([`src/automation/dom.ts:7,91-94`](src/automation/dom.ts)). | ARIA combobox/listbox and custom widgets are not detected or operated. |
| Iframes | Scan emits a warning when any iframe exists ([`src/automation/dom.ts:75`](src/automation/dom.ts)). | No frame-targeted scan or fill; cross-origin controls are inaccessible in current design. |
| File upload | File input is identified but skipped; there is no assignment of arbitrary file paths ([`src/automation/dom.ts:80-86`](src/automation/dom.ts)). | User must use the website picker; no resume bytes/upload integration. |
| DOM reference stability | Refs are per-content-script element identities; fill rejects detached refs ([`src/automation/dom.ts:8-10,25-29,80-85`](src/automation/dom.ts)). | Refs do not survive navigation/reinjection, as expected, and strong `elementsByRef` entries are never removed; long-lived SPA replacement can retain detached elements. Recovery needs rescan. |
| Validation | Native `checkValidity` over selected visible controls, plus final form-level check before submit ([`src/automation/dom.ts:102-120`](src/automation/dom.ts)). | No adapter-specific validation, async/server-side validation, custom control errors, or broader browser test matrix. |
| Review invalidation | UI edits increment review revision; worker also increments on detected form mutation ([`src/ui/main.tsx:74-75`](src/ui/main.tsx), [`src/background/service-worker.ts:10-16`](src/background/service-worker.ts)). | It depends on the incomplete observer signature; full review freshness is not established. |

### P1 — ATS coverage is one native-field adapter plus detection-only labels

| Platform | Detection | Extraction | Filling | Validation | Browser-tested | Live-site verified |
|---|---|---|---|---|---|---|
| Greenhouse | Yes ([registry](src/ats/registry.ts:5), [adapter](src/ats/greenhouse.ts:7-13)) | Yes; job details plus common native fields ([`src/ats/greenhouse.ts:15-25`](src/ats/greenhouse.ts)) | Yes, delegated to universal native fill ([`src/ats/greenhouse.ts:25-27`](src/ats/greenhouse.ts)) | Yes, delegated to native validation ([`src/ats/greenhouse.ts:27`](src/ats/greenhouse.ts)) | Mock fixture only; script has Greenhouse fixture coverage ([`scripts/browser-smoke.mjs:72-80`](scripts/browser-smoke.mjs)) | No evidence found |
| Lever | Detection only | No distinct implementation | No distinct implementation | No distinct implementation | No platform-specific evidence | No evidence |
| Workday | Detection only | No distinct implementation | No distinct implementation | No distinct implementation | No platform-specific evidence | No evidence |
| SmartRecruiters | Detection only | No distinct implementation | No distinct implementation | No distinct implementation | No platform-specific evidence | No evidence |
| Ashby | Detection only | No distinct implementation | No distinct implementation | No distinct implementation | No platform-specific evidence | No evidence |

No adapter-specific browser tests exist for React-driven platform forms or conditional pages. The Greenhouse adapter is structurally an adapter but its form operations are shared native operations; it should not be represented as bespoke complete ATS automation.

### P1 — Intern Tracker integration contract is not directly implementable as written

**Verified extension facts:** `API_CONTRACTS.md` proposes `/api/v1/extension/profile`, `/resumes`, `/knowledge`, and `/applications` shapes and says they are proposals, not existing endpoints ([`API_CONTRACTS.md:1-7`](API_CONTRACTS.md)). No extension API client/auth/provider implementation was found in the extension source; settings/profile/answers/tasks are local ([`src/persistence/store.ts:4-39`](src/persistence/store.ts)).

**Verified neighboring backend facts (source inspection only):** API v1 includes auth, profile, candidate records, resumes, applications, and workspace routers, but no separately registered `extension` router in the inspected app ([`../Intern_Tracker/src/intern_tracker/api/app.py:98-112`](../Intern_Tracker/src/intern_tracker/api/app.py)). Existing candidate profile is authenticated-user scoped and has GET/PUT routes ([`../Intern_Tracker/src/intern_tracker/api/routes/profile.py:153-170`](../Intern_Tracker/src/intern_tracker/api/routes/profile.py)); candidate records expose separate education/experience/skills/projects routes ([`../Intern_Tracker/src/intern_tracker/api/routes/candidate_records.py:140-162,224-246,313-335,542-564`](../Intern_Tracker/src/intern_tracker/api/routes/candidate_records.py)). Saved answers are under `/profile/saved-answers`, not proposed `/extension/knowledge` ([`../Intern_Tracker/src/intern_tracker/api/routes/profile.py:337-378`](../Intern_Tracker/src/intern_tracker/api/routes/profile.py)). Resumes have list/upload/version/download endpoints ([`../Intern_Tracker/src/intern_tracker/api/routes/resumes.py:169-183,581-619`](../Intern_Tracker/src/intern_tracker/api/routes/resumes.py)). Application records use list/create/get/patch/timeline routes ([`../Intern_Tracker/src/intern_tracker/api/routes/applications.py:295-336,447-460,589-590`](../Intern_Tracker/src/intern_tracker/api/routes/applications.py)). Workspace has extension session pairing/revocation routes ([`../Intern_Tracker/src/intern_tracker/api/routes/workspace.py:355-413`](../Intern_Tracker/src/intern_tracker/api/routes/workspace.py)).

**Contract mismatches and missing work:**

- The extension spec assumes simple profile/resume/knowledge/application provider methods; backend profile records and education/experience/project records are separate, have verified/consent fields, and use backend IDs/versioning. The extension’s local profile schema is structurally different ([`src/shared/domain.ts:11-23`](src/shared/domain.ts)). A versioned mapping and conflict policy are missing.
- Extension resume records are filename/type/version metadata only; backend resume APIs upload bytes and track versions. There is no secure resume selection/download/upload or byte-handling contract in the extension ([`src/shared/domain.ts:19`](src/shared/domain.ts), [`src/automation/dom.ts:80-86`](src/automation/dom.ts)).
- Local reusable answers do not map directly to saved answer CRUD (local records include sensitivity, reuse and history; contract proposes search/update semantics; backend routes inspected expose list/create/delete and require checking schemas before mapping updates).
- Local application tasks are tied to a browser tab/URL and transient field refs; backend application records are durable lifecycle/timeline records. The contract lacks deduplication/idempotency, source/ATS URL identity, field-level answer evidence, explicit submission outcome semantics, and reconciliation when submission is uncertain.
- The backend uses authenticated user/session dependencies and CSRF for mutating requests ([`../Intern_Tracker/src/intern_tracker/api/dependencies.py:40-68`](../Intern_Tracker/src/intern_tracker/api/dependencies.py)); its frontend client sends `credentials: 'include'` and reads the `it_csrf` cookie to set `X-CSRF-Token` ([`../Intern_Tracker/frontend/src/api.ts:26-34,51-61`](../Intern_Tracker/frontend/src/api.ts)). The extension has no pairing/auth flow. Its current host permission and CSP do not establish backend CORS, credential, cookie, CSRF, extension-session, revocation, or account-switch behavior. Backend CORS allows only configured origins ([`../Intern_Tracker/src/intern_tracker/api/app.py:59-66`](../Intern_Tracker/src/intern_tracker/api/app.py)). Do not assume the first-party web client auth flow works from an extension origin.
- AI consent, profile verification, tenant ownership, resume privacy, audit events, and deletion need explicit mapping. No proposed extension contract establishes scopes or consent propagation.

**Conclusion:** concepts can map to existing backend capabilities, but the proposal cannot be wired directly. The verified route layout already contains useful building blocks; this report does not claim the proposed routes exist. A contract and authentication design review must precede implementation.

## 3. Security findings

| Priority | Finding | Evidence and realistic mitigation |
|---|---|---|
| P1 | **Provider API keys are plaintext in extension storage.** | `ProviderConfig` includes `apiKey` ([`src/shared/domain.ts:35-37`](src/shared/domain.ts)); settings persist it as part of `appSettings` ([`src/persistence/store.ts:33-34`](src/persistence/store.ts)); status docs acknowledge Chrome local storage is not encrypted. Extension export excludes the key ([`src/persistence/store.ts:35-38`](src/persistence/store.ts)), which is a good boundary but not at-rest protection. Mitigate with a deliberate credential lifecycle: minimize retention, clear/revoke controls and clear warnings; consider OS-backed storage only if a supported, reviewed mechanism is available. Do not move the key into content/page context or backend without explicit product/security design. |
| P1 | **Optional host permission is broad.** | Manifest requests optional `https://*/*` and local HTTP patterns ([`public/manifest.json:7-12`](public/manifest.json)). The UI’s user-initiated permission flow reduces exposure, but a grant can cover arbitrary HTTPS sites. Prefer requesting the exact current origin and explain/revoke grants; test least-privilege behavior. |
| P1 | **Approval revision does not fully bind to field state.** | Observer and expected-fields omissions described above ([`src/content/content-script.ts:30-42`](src/content/content-script.ts), [`src/background/service-worker.ts:48-50`](src/background/service-worker.ts), [`src/automation/dom.ts:111-120`](src/automation/dom.ts)). Fail closed on any reviewed-field or form fingerprint mismatch; include blank and selected state. Preserve task+tab+revision+URL checks. |
| P2 | **Worker request validation is uneven.** | AI payload is length/type-checked and sender-gated, while worker first casts arbitrary input and form-change path trusts message shape and sender tab ID ([`src/background/service-worker.ts:8-19,31-42`](src/background/service-worker.ts)). Content listener has explicit validation ([`src/content/content-script.ts:3-18`](src/content/content-script.ts)). Use discriminated runtime schemas for every message, validate sender/frame/document and bind form-change to the tracked tab URL/task, and validate stored task/settings data before acting. |
| P2 | **Profile/answer/task data is sensitive local data.** | Personal profile and answer contents live in `storage.local`; export intentionally includes profile, answers, queue and settings ([`src/persistence/store.ts:4-39`](src/persistence/store.ts)). Export is not a credential export, but it can contain personal and application details. Keep export user-triggered, clearly identify included fields, and test no secrets in logs/errors. Add retention/delete/export tests for PII and sensitive answers. |
| P2 | **AI request data leaves the browser when a remote provider is selected.** | Worker sends job description and candidate facts to selected provider ([`src/background/service-worker.ts:31-32`](src/background/service-worker.ts)); providers send HTTP requests ([`src/ai/providers.ts:17-43`](src/ai/providers.ts)). No live call was made. Existing prompt instructs no invented facts, but this is not enforceable output validation. Require clear per-request disclosure/consent, data minimization, provider-specific retention disclosure, factual review, and provider response boundary tests. |
| P2 | **DOM ref map retains detached nodes.** | `elementsByRef` is a strong `Map` and entries are added on every scan without cleanup ([`src/automation/dom.ts:8-10,25-29`](src/automation/dom.ts)). Add pruning on scan/mutation or use a design that does not retain obsolete nodes; test repeated SPA rerenders. |

**Positive verified controls:** key material is omitted from export; provider calls originate from extension UI; page submissions require a current task/revision/URL and per-task user confirmation; content script validates operation payload shape; CAPTCHA/password gates stop submission; uncertain outcomes are not marked confirmed. These controls are useful but do not address the gaps above.

## 4. Missing tests and evidence limits

The current tests are focused unit and local fixture tests. The inspected test code does not establish:

1. Queue scheduler concurrency limits, fairness, tab coordination, pause/cancel during work, two extension surfaces racing writes, worker suspension, browser restart, and close/navigation recovery.
2. Submission approval fail-closed behavior for blank field drift, changed select options, checkbox/radio groups, autofill, programmatic property-only changes, page URL/document replacement, and simultaneous approvals.
3. React/Vue/Angular-controlled fields, custom dropdowns, multi-step forms, cross-origin/same-origin iframe fields, shadow DOM, async/server-side validation, and file picker flows.
4. Realistic per-platform fixtures for Lever, Workday, SmartRecruiters, and Ashby; adapter-specific extraction/filling/validation. Detection-only labels must not be counted as adapter coverage.
5. Actual extension permission request/revocation and host isolation across origins; message spoof/malformed/oversized payload cases; corrupted persisted data; secret/PII log checks.
6. Any extension-to-Intern-Tracker contract tests, authentication/pairing, CSRF/CORS, account switching, tenant isolation, schema mapping, resume bytes/version handling, saved-answer sync, application idempotency, deletion, and synchronization after uncertain submission.

The status report says 23 tests pass and lists local browser smoke coverage, but this audit did not rerun them. Existing fixtures are not live-site verification, and no source evidence found establishes live ATS or backend integration.

## 5. Prioritized recommended implementation order

Recommended order is dependency-aware. Each milestone below is a proposal and acceptance target, not a claim that the work exists.

### A1 — Close review freshness and submission safety gaps (P0/P1)

**Scope:** Complete field/form snapshot; revision binding; mutation coverage; queue approval race control; explicit unsafe/unknown controls.

**Acceptance criteria:**

- Every reviewed control, including blank controls, selections, checked state, enabled/required state, and frame/form identity is represented in a stable snapshot.
- Any change to that snapshot after review invalidates approval. Immediately before `requestSubmit`, the page re-reads the complete snapshot and rejects mismatch.
- Concurrent/replayed approval messages can produce at most one submit attempt for a given task/revision; unrelated tasks’ approval cannot authorize it.
- Tests prove blank-to-filled, option replacement, checkbox/radio drift, programmatic value changes, URL/document change, duplicate approval, and CAPTCHA/password stops all fail closed.
- UI never labels an initiated click as confirmed submission; confirmation requires separately defined reliable page evidence.

### A2 — Make local queue state reliable and accessible (P1)

**Scope:** Correct transition/UI mismatch; atomic state mutations; robust worker/browser recovery; true pause/cancel semantics and task progress.

**Acceptance criteria:**

- All rendered queue actions are legal from every state or explicitly disabled with a reason; ready-for-review pause has defined behavior.
- Concurrent side panel/popup/background writes cannot silently overwrite a newer task or lose unrelated task updates; use serialized/transactional mutations with stale revision rejection.
- Recovery tests cover worker stop/restart, browser restart, tab close/navigation, provider interruption, and submit interruption; preparation can resume only after current tab/page revalidation.
- Queue UI shows per-task current stage, progress, errors, and user action needed from persisted state.
- No recovery or queue start triggers submission; approval stays bound to one current task/revision.

### A3 — Implement scheduler/concurrency only after A2 (P1)

**Dependency:** A2 persistence and recovery.  
**Scope:** User-configurable preparation concurrency, scheduler ownership/leases, tab coordination, cancellation.

**Acceptance criteria:**

- User can configure concurrency within a documented safe range; active preparation never exceeds it, including after worker restart or multiple extension surfaces.
- Scheduler advances only preparation tasks; it cannot invoke submit or interpret a queue start as approval.
- Pause/cancel take effect at documented boundaries and abort cancellable provider work; tabs/tasks are not duplicated.
- Tests cover multiple queued tasks/tabs, ordering, limits, errors, restart, and per-task progress. No real-site submission occurs in scheduler tests.

### A4 — Harden universal automation and define supported boundary (P1/P2)

**Dependency:** A1 snapshot contract.  
**Scope:** Framework-controlled fields, dynamic pages, custom controls, frames, multi-step forms, validation, ref lifecycle. Prioritize by fixture-backed demand; keep unsupported controls manual.

**Acceptance criteria:**

- Framework fixtures prove values persist in application state after fill and readback; unsupported controls remain untouched and visibly flagged.
- Multi-step behavior is step-at-a-time with rescan/review after each page/step transition; no blind sequence of clicks.
- Iframe behavior is explicit: supported same-origin frames are separately scanned with per-frame permissions and references, or clearly/manual-only; cross-origin frame content is never assumed accessible.
- Custom widgets are only supported where adapter-specific deterministic roles/options and tests exist.
- Ref maps release disconnected elements; validation and review invalidation cover all supported controls.

### A5 — Raise ATS adapter coverage by platform (P2)

**Dependency:** A1 and A4 canonical control/snapshot behavior.  
**Scope:** One platform at a time; distinguish detection, extraction, filling, validation, browser fixture pass, and live verification in product/status docs.

**Acceptance criteria per platform:**

- A maintained fixture covers common and conditional fields, native/custom controls, validation/error states, form changes, and supported iframe cases.
- Adapter has tested detection, job context extraction, field extraction, fill/readback, validation, and review invalidation; unsupported cases are explicit.
- Browser fixture tests pass without external calls. A live-site claim requires separately authorized, non-submitting verification and must state tested site/flow/date; never submit a real application.
- Registry reports “detection only” until all applicable automation capabilities pass.

### A6 — Security/privacy hardening for local operation (P1/P2)

**Dependency:** A1 message and state invariants; can begin in parallel with A2 after scope review.  
**Scope:** API key lifecycle, minimum host access, runtime schemas, PII export/data retention, provider disclosure, DOM retention.

**Acceptance criteria:**

- API keys are not present in exports, page context, content messages, logs, or error strings; save/edit/delete/clear behavior is covered by tests and UI states the storage protection/limitations clearly.
- Site permission is scoped to the user-selected origin and can be reviewed/revoked; no host is accessed without permission.
- Every worker/content message and persisted record is runtime-validated with bounded payloads and sender/task/tab/frame checks.
- Export explicitly documents and tests all included PII and excludes key material; clear-all removes all extension data.
- Remote-provider requests display/record user consent and minimize transmitted context; tests use mocks only.

### A7 — Redesign and test backend integration contract (P1 before any sync implementation)

**Dependency:** Do before coding network integration; can proceed independently of A3–A5.  
**Scope:** Map existing backend routes/schemas; define pairing/auth, consent/scopes, profile merge/versioning, resume lifecycle, answers, application lifecycle and idempotency.

**Acceptance criteria:**

- Contract names only routes actually implemented or approved backend additions; each method has request/response/error schemas, versioning, pagination, idempotency, ownership, deletion and conflict behavior.
- Auth design uses the backend’s approved extension-session/pairing lifecycle or an explicitly approved alternative; documents extension origin CORS, credentials, CSRF, refresh/revocation, account switching and tenant isolation. No user/password or long-lived session secret is exposed to content scripts.
- Profile and candidate-record field mapping covers backend IDs, verification, consent, and conflict resolution.
- Resume contract covers metadata, secure bytes/version selection/download/upload, deletion, and ownership without arbitrary filesystem access.
- Knowledge contract maps sensitivity, confirmation, reuse, expiration, history, and backend available CRUD semantics.
- Application sync maps extension tasks to durable backend application records/timeline with idempotency and uncertain-submit reconciliation; a local click is never recorded as confirmed application submission.
- Contract tests run against isolated mocked/test backend fixtures; production is not used for validation.

## 6. Dependencies at a glance

| Work | Depends on |
|---|---|
| A1 review/submission safety | None; do first. |
| A2 queue reliability | A1 approval invariant should remain intact. |
| A3 scheduling/concurrency | A2 atomic state, recovery, tab ownership. |
| A4 universal controls | A1 complete review snapshot; some refactor may inform A5. |
| A5 platform adapters | A1 snapshot and A4 canonical behavior. |
| A6 security/privacy | Message schemas share A1/A2 contracts; permission/key work is otherwise independent. |
| A7 backend contract | Independent research/design; required before any network synchronization implementation. |

## 7. Audit disposition

The status report’s E0–E11 label is too broad if read as complete queue management, universal ATS automation, secure credential storage, or Intern Tracker integration. Evidence supports a local MVP and fixture-verified path, with one Greenhouse native-form adapter and explicit manual review. Close A1 before relying on submission approval freshness, A2 before multi-surface queue use, then implement only individually tested adapter/backend capabilities. No source implementation was changed for this audit.

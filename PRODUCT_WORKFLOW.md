# Product Workflow

## Detect and prepare

1. A content script observes only an allowed, active tab and reports a potential form to the extension worker. The UI offers a user-controlled start.
2. Analyzer evaluates URL, DOM signatures, actual form structure, iframe boundaries, and supported adapter capability. It returns evidence, confidence, and either a supported adapter, universal automation, or a request for user assistance.
3. The queue creates a durable preparation task tied to tab identity and URL. It may prepare work in the background but cannot submit.
4. The selected engine extracts canonical fields and job context. Candidate/profile and resume metadata come from a local mock provider initially.
5. Deterministic mapping runs first. Knowledge lookup uses exact and normalized matches, then conservative lexical/semantic candidates. Sensitive/changing answers require current user confirmation.
6. If needed, the active BYOK provider receives minimized, explicitly disclosed context to draft a job-specific response. User profile facts are the only allowed factual grounding. Invalid or unsupported output becomes needs-input.
7. Filling preserves pre-existing user values, sets supported controls using native events, observes dynamic changes, then validates required fields, values, and form state.
8. Side panel shows fields, sources, confidence, drafts, warnings, and missing information. User edits/corrects and marks a reviewed snapshot ready.
9. Final submit action is enabled only by a fresh explicit approval for this exact application and current review revision. Changing the form or review invalidates approval.
10. The engine observes page outcome; store click/request/confirmation/failure/uncertainty separately. Never equate click with success.

## Queue and recovery

Queue task states and transitions are defined in [APPLICATION_QUEUE_SPECIFICATION.md](APPLICATION_QUEUE_SPECIFICATION.md). A configurable low concurrency limit defaults to one active preparation per tab, with no cross-tab submissions. Navigation, inaccessible iframe, CAPTCHA, authentication gate, or ambiguous action pauses the task and requests user help. Retry only idempotent preparation steps; never blindly retry submission.

## Knowledge and question handling

Classify as reusable personal, job-specific, sensitive/changing, or unknown. Reuse a confirmed reusable answer only when its policy and freshness permit. Job-specific answers are generated against the current job/company, not transplanted from another employer. Ask before saving new answers; sensitive answers require explicit opt-in, clear purpose, visibility, and freshness re-confirmation. See [APPLICATION_KNOWLEDGE_SPECIFICATION.md](APPLICATION_KNOWLEDGE_SPECIFICATION.md).

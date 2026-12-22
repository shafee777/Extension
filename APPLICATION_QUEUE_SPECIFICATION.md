# Application Queue Specification

## State machine

`queued -> detecting -> extracting -> mapping -> knowledge_lookup -> generating -> filling -> validating -> ready_for_review`. User can pause/resume/cancel preparation; an error can become `needs_user`, or retryable `retry_wait`, then resume from a safe checkpoint. `ready_for_review` is not a pausable preparation state: preparation is complete and the next action is review, cancellation, or per-application approval. `ready_for_review -> awaiting_approval -> submitting -> confirmation_observed | submission_uncertain | submission_failed`. User may abandon before submit. Submission outcomes are terminal until explicitly reconciled; never auto-retry.

Persist state before/after each asynchronous boundary. Recovery revalidates tab ID, URL, document token and form revision; stale tasks move to `needs_user`. Idempotent detection/extraction/mapping may retry with bounded attempts/backoff. AI may retry only with an explicit idempotency policy; avoid duplicate cost. No queue-level approval grants submission authorization to another task.

## Scheduling and coordination

The extension stores independent per-tab preparation records and exposes pause, resume, cancel and review. It does not currently run an autonomous batch scheduler or expose a concurrency setting; users start work from each tab. Store task IDs and tab IDs, not live worker references. Cancel stops future UI work but cannot undo a page operation already sent. Queue start never submits.

## Approval invariant

Approval record binds `applicationId`, `reviewRevision`, observed URL/document token, selected resume, and timestamp. Any field/form/review change invalidates it. Approval is initiated by a direct user gesture in trusted extension UI and consumed once by the submission controller. AI, page messages, queue scheduler, and prior approvals cannot create it. Immediately revalidate, then submit once; if outcome is unclear, stop and mark uncertain.

## Durable record

Persist state, stage, attempts, sanitized error code, app/tab association, review revision, and outcome evidence. Do not persist page secrets or unbounded DOM snapshots. See [PRODUCT_WORKFLOW.md](PRODUCT_WORKFLOW.md).

# Data Models

All persisted records are versioned, timestamped ISO-8601 UTC, validated at boundaries, and keyed by opaque IDs. Sensitive values are local by default. Never place credentials or full answers in logs.

## Candidate profile

`CandidateProfile {schemaVersion, updatedAt, personal, education[], skills[], experience[], projects[], resumes[], preferences}`. Education, experience and project records have stable local IDs and structured user-entered facts. Personal fields include first/last/full name, email, phone and location. Resume is metadata only: ID, filename, MIME/type, target role, version and creation date; no arbitrary path or file bytes. Preferences are user-entered. Sensitive work authorization is not automatically mapped into a form.

## Detected field

`DetectedField {id, elementRef, label, normalizedLabel, type, required, options?, currentValue?, source: ats_adapter|universal, confidence: 0..1, evidence[], mapping?, status, frameStatus}`. Field types include text/email/phone/number/textarea/select/radio/checkbox/file/date/custom. `elementRef` is an ephemeral document-scoped locator, never serialized as a DOM object. Mapping contains profile path or answer ID, confidence, and source. Status: detected/mapped/filled/needs_input/validation_failed. Keep existing user values unless user requests replacement.

## Knowledge

`ReusableAnswer {id, originalQuestion, normalizedQuestion, normalizedKey?, category, answer, userConfirmed, reuseEnabled, sensitive, sourceApplication?, createdAt, updatedAt, lastConfirmedAt?, expiresAt?, version, history[]}`. Categories: personal, education, employment, availability, preferences, work_authorization, relocation, other. Sensitive answers include authorization/sponsorship and protected disclosures; default reuse false and no retention without explicit opt-in. Store version metadata and edits, but deletion removes answer and history.

## Application and queue

`ApplicationRecord {id, jobContext, company?, title?, url, atsId?, engine, status, selectedResumeId?, fieldSummary, reviewRevision, approval?, outcome?, evidence[], timestamps}`. Outcomes distinguish submit_clicked, request_observed, confirmation_observed, failed, uncertain. Evidence has kind, timestamp, sanitized visible confirmation summary, URL, and optional screenshot only with explicit user policy; never store arbitrary page content by default.

`QueueTask {id, applicationId, tabId, observedUrl, documentToken, state, stage, attempt, retryAt?, error?, createdAt, updatedAt}`. State machine in queue specification. Tab/document references are revalidated after recovery.

## AI provider

`ProviderConfig {id, providerId, displayName, model, endpoint?, credentialRef, enabled, createdAt, updatedAt}` and one `activeProviderId`. Never put raw key in messages/UI DOM. Usage data is optional and provider-reported only; never invent it. Provider secrets require protection decision before E6.

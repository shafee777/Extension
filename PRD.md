# Product Requirements

**Status:** E0 proposed; requires user approval before implementation. **Product:** Intern Tracker AI Apply, an independently usable Chrome extension for assisting with external application websites.

## Problem and goal

Applicants repeatedly enter the same verified information, encounter differently structured application forms, and need to keep control of generated content and submission. The extension should identify a potential application page, understand its fields, prepare answers from the candidate's confirmed information, validate the result, and leave review and submission decisions to the user.

## Scope

In scope: application-page and ATS detection; ATS adapter registry; universal DOM-based form understanding; canonical field representation; candidate profile; multiple resume metadata and user-authorized selection; deterministic field mapping; reusable question/answer knowledge with sensitivity controls; configurable BYOK AI provider registry; persistent preparation queue; review, explicit per-application submission approval, and evidence-based outcome record; local mock providers and future versioned integration contracts.

Out of scope: vacancy discovery, resume authoring, recruitment management, replacing Intern Tracker, automatic application submission, CAPTCHA/MFA/access-control circumvention, storing job-site credentials, or reproducing discovery connectors.

## Users and requirements

The primary user is a job seeker who wants assistance preparing applications without surrendering control of claims or submission. The user can inspect detected fields and source mappings, correct or skip uncertain fields, edit generated drafts, manage profile and reusable knowledge, select a resume for each application, manage queued work, and approve every final submission independently.

The system shall prefer deterministic mappings for known profile data and search reusable knowledge before calling an LLM. AI output is a draft, must be grounded in supplied verified facts and job context, must be validated as untrusted, and cannot authorize actions. Low-confidence fields and sensitive/changing answers require user handling. Unsupported or gated forms stop safely.

## Product constraints

MV3 service workers may be suspended; durable state belongs in extension storage and processing must recover. Content scripts run in isolated worlds but interact with hostile page DOM. Browser permissions must be narrow; use optional host access and user initiation where practical. Arbitrary paths cannot be assigned to file inputs; browser file selection needs explicit user interaction. A clicked submit control is not evidence of successful submission.

## Acceptance outcomes

1. Relevant and irrelevant local mock pages are classified with visible rationale and confidence.
2. Supported ATS and universal paths emit the same canonical field model.
3. Verified facts map deterministically; ambiguity remains visible for review.
4. Confirmed reusable answers are searched before AI generation; sensitive answers are never silently reused.
5. Queue preparation persists across worker suspension and does not submit.
6. A submission action requires an explicit approval bound to that application's current review snapshot; confirmation status distinguishes observed, failed, and uncertain results.
7. Profiles, API keys, and sensitive answers are not exposed to webpage scripts or unnecessarily sent to providers.
8. Mock-based unit, integration, and browser tests cover expected and unsafe cases before a milestone is accepted.

## Non-functional goals

Transparent, recoverable, accessible, least-privilege, modular, testable, and useful without an Intern Tracker backend. Performance should avoid repeated full DOM scans and unnecessary model calls. No fabricated personal facts or progress indicators.

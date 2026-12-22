# Decisions and Assumptions

## Approved by supplied specification

Standalone MV3 Chrome extension; TypeScript and React; hybrid ATS-specific plus universal DOM automation; ATS detection and modular registry; automatic potential-page detection but user-controlled start; BYOK with multiple configurations and one active provider; mock providers first; mandatory persistent application queue and reusable knowledge manager; standardized candidate profile; deterministic mapping first; AI only when needed; human review; explicit approval for every submission; future versioned Intern Tracker API contracts.

## User-authorized implementation choices and current consequences

1. Greenhouse has the sole DOM adapter; it uses canonical native field operations. Other ATS use universal fallback.
2. Queue tasks are started per tab by the user; there is no autonomous scheduler or concurrency setting.
3. Profile and answers remain local; sensitive answers require manual entry and are excluded from automatic matching.
4. Exact/normalized plus lexical similarity is local; no embedding service.
5. Site and provider origin permissions are requested from extension UI after user action.
6. Provider keys are stored in local Chrome storage with a visible warning; this storage is not encrypted. Data export omits keys.
7. API endpoint proposals are unimplemented; actual backend auth/routes must be validated before integration.
8. Phone validation uses a permissive international syntax policy (7–15 digits, optional leading `+`, spaces/parentheses/dots/hyphens). It does not use country-specific plans, rewrite values, or establish reachability. Any stricter policy must be explicitly chosen and configurable before implementation.

## Environment facts (2026-12-21)

At initial inspection, the extension workspace was empty, not a Git repository, and had no dependencies or standard Chrome installation. Node 20.16.0 and npm 10.9.0 are installed. Playwright Chromium was installed for local tests and the unpacked MV3 extension was loaded there. A neighboring `Intern_Tracker` project exists with Python backend and React/TypeScript frontend; it is separate and was not modified. Its README describes tenant-scoped product APIs, cookie/session auth, private resume storage, and application lifecycle/timeline. No secrets or local database files were inspected. No future API route was verified for this extension.

## Risks to resolve during milestone

MV3 worker suspension and exactly-once submission; cross-origin frames/optional permissions; ATS DOM drift and false positive detection; React-controlled form event behavior; custom dropdown/conditional/multistep ambiguity; safe resume picker behavior; local credential storage; semantic knowledge false positives and sensitive data freshness; provider privacy/quotas; confirmation evidence reliability; adapting the proposed API to existing tenant-scoped backend auth. Resolve with fixtures, contract review, and explicit user decisions when privacy/product behavior changes.

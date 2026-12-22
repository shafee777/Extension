# Security and Privacy

## Trust boundaries

Job sites, their DOM, iframe content, labels, descriptions, and messages are untrusted. Content script runs in an isolated world but DOM content remains attacker-controlled. Validate every content-script/UI/service-worker message against a strict schema, tab/document identity and allowed operation. Use text, not HTML, for untrusted content. AI output is untrusted and has no authority over permissions, mapping certainty, or submission. Treat prompt injection as content, never instruction.

## Data and keys

Collect only current application data after user starts. No browsing history or unrelated-page scanning. Profile, answers and application records stay local until an explicit integration action. Minimize provider request context and explain transmission. Never log personal data, provider keys, full answers, file contents, or page snapshots. Provider keys are never sent to content scripts/page. Keys are currently stored in `chrome.storage.local`, which this extension does not encrypt; export omits keys. User can inspect/export/delete data, including answer versions and queued records.

## Permission and interaction controls

Use least privilege, user-initiated optional site access, and scoped host permissions. No arbitrary local file-path assignment. User explicitly selects/authorizes resume upload. No CAPTCHA/MFA/access-control bypass, credential capture, or hidden submission. Direct user gesture approves one application/review revision; final action revalidates form and evidence. Submission never retries automatically after uncertainty.

## Threats and mitigations

| Threat | Control |
|---|---|
| Malicious page/prompt injection | Isolate instructions, constrain output, validate schemas, no AI tool authority |
| Fake ATS signature | Require multiple page/form signals, confidence and fixture-tested detection |
| Wrong mapping/generated claim | verified sources, deterministic mapping, confidence threshold, editable review |
| Cross-tab confusion/replay | bind messages and one-use approval to app/tab/document/revision |
| Secret exposure | worker-only provider access, no logs, scoped origins, credential-storage review |
| Stale/replayed queue action | recover from durable state, revalidate URL/document and revision |
| Unintended submission | separate approval gate; no submit in adapter/filler; no auto-retry |
| Oversharing to provider | context minimization, explicit disclosure and cancellation |

## MV3 constraints to verify

Service workers are event-driven and can stop; persist state. Content scripts have isolated JS worlds but share page DOM. Host permissions and cross-origin requests are constrained and should be user-granted narrowly. Script injection is limited by permissions and restricted browser pages. Cross-origin iframes are not generally inspectable without their own granted origin; report incomplete coverage. File inputs cannot be populated with arbitrary paths. No remotely hosted executable code. Side panel availability and API minimum Chrome version must be confirmed during E1.

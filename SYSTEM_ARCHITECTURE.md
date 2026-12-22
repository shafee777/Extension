# System Architecture

## Design

MV3 extension with one trusted service worker as coordinator, a content-script bridge per granted application tab, and React popup/side-panel surfaces. Keep domain/application logic in typed modules independent of Chrome APIs. Use message contracts with runtime validation; page-derived values are untrusted. Content scripts inspect/interact with DOM but never receive provider keys. The service worker owns provider calls, orchestration, permissions, and durable transitions. UI communicates through the extension message bus. All providers are replaceable interfaces; local mock implementations are the initial source of profile, AI, knowledge, and tracker behavior.

```text
Popup / Side Panel (React)
          | validated runtime messages
Service worker: permissions, tab coordinator, queue, submission gate
          | validated tab-scoped messages
Content script: page analyzer, ATS registry, universal DOM engine
          | canonical results
Application domain: mapping, knowledge, AI orchestration, validation
          | provider interfaces
chrome.storage / IndexedDB: queue, profile, settings, knowledge, records
```

## Physical modules (planned)

`src/shared`: schemas, IDs, errors, message envelope, domain types. `src/background`: service worker, permission broker, tab coordinator, queue/recovery, approval and submission controller. `src/content`: DOM inspection, mutation tracking, event-safe filler, frame reporting. `src/ats`: signature detector, adapter contract/registry, individual verified adapters. `src/automation`: universal detector, semantic field classifier, confidence, canonical field operations, validator. `src/application`: profile/mapping, question classification, knowledge service, job context, resume selector, preparation orchestrator. `src/ai`: provider registry, OpenAI/Gemini/Claude-compatible adapters only when individually implemented, mock, response validation, usage. `src/integration`: profile/knowledge/tracker contracts and mock implementations. `src/persistence`: repository interfaces, chrome.storage/IndexedDB adapters, migrations/export/delete. `src/ui`: popup, side panel and reusable accessible components. `tests`: unit, integration, fixture pages, Playwright scenarios.

## Boundaries and flow

ATS adapter and universal paths must implement the same engine contract and return `DetectedField[]`; only the registry chooses the engine. Application preparation consumes canonical results and provider interfaces, not page-specific selectors. Provider request is outbound from trusted extension context; only minimized, user-visible context passes. A strict gate sits between ready-to-review and submit and is inaccessible to AI. Persistence stores no DOM nodes or secrets in page context. Queue tasks include a stable tab ID and observed URL/document identity to detect stale navigation.

## Persistence

Use `chrome.storage.local` for small versioned settings/profile/queue metadata and IndexedDB for larger structured answer history and application evidence if needed. Prefer repositories behind interfaces. Migrate schemas explicitly; transactional updates and storage quotas/errors must be handled. Chrome storage is not a secure vault: credentials require a separately assessed local protection approach and must never be synchronized by default. Profile export/delete covers all stores.

## Permissions

Start with only required extension APIs (`storage`, `sidePanel`, `activeTab`, `scripting`, possibly `tabs`); justify each in E1. Request `optional_host_permissions` for user-selected application origins at task start. Avoid `<all_urls>` and background collection. Provider network access should be scoped to known provider origins and run in the service worker; verify MV3 host/CORS constraints in E1. No remote hosted code.

## Decisions pending approval

Documented in [DECISIONS_AND_ASSUMPTIONS.md](DECISIONS_AND_ASSUMPTIONS.md): initial adapter, profile source/local encryption, provider credential persistence, semantic matching implementation, queue concurrency, and exact optional permission UX. Recommendations are deliberately conservative and must be approved before implementation where they affect privacy or product behavior.

# Implementation Roadmap

The user authorized E1–E11 after E0. Each milestone was implemented and verified where possible; acceptance boundaries are reported here rather than treating unimplemented platform behaviors as complete.

| Phase | Deliverable | Acceptance |
|---|---|---|
| E0 Discovery and Architecture | 18 specification documents and approved architecture | Complete |
| E1 Foundation | MV3 manifest, React/TypeScript/Vite, popup/side panel UI, service worker, scoped permissions | Complete: packaged extension worker and UI loaded in Chromium |
| E2 Detection | URL heuristic, form evidence, ATS registry, confidence and UI | Complete for local/known signatures; unsupported platforms use universal fallback |
| E3 Universal engine | Canonical fields, semantic labels, native filling, validation, MutationObserver invalidation | Core complete; no custom dropdown automation, cross-origin iframe access, or automatic multi-step progression |
| E4 Adapter framework | Adapter contract/registry, Greenhouse DOM adapter, universal fallback | Complete against browser mock fixtures; real-site ATS drift has not been verified |
| E5 Profile/mapping | Local profile editor, repeatable education/experience/projects, deterministic mapping, resume metadata/selection | Complete for structured local records; resume bytes are not retained/uploaded |
| E6 BYOK manager | Mock plus OpenAI Responses, Gemini, and Claude adapters; one active provider; origin permission | Complete for request/response contracts; live key/provider calls were not made |
| E7 Knowledge | Structured answers, normalized matching, categories, sensitive/manual controls, edit/delete/history | Core complete; matching is local lexical similarity, not embeddings |
| E8 Queue | Durable per-tab records, state transitions, pause/resume/cancel, startup/tab recovery | Core records/recovery complete; no autonomous background batch scheduler or concurrency setting |
| E9 Preparation | Profile mapping, answer lookup, AI draft, manual edits, fill/validation | Complete as a user-driven flow; preparation steps are not automatically scheduled across multiple tabs |
| E10 Review/submission | Revision-bound approval, URL/field revalidation, submit guard, confirmation evidence | Complete for supported standard forms; uncertain outcomes are never auto-retried |
| E11 Reliability | Unit, fixture-browser, installed MV3 smoke, docs and security review | Core checks passed; no live ATS/provider integration or full multi-step/iframe E2E coverage |

### E0 acceptance

All 18 required documentation files exist; environment and neighboring repository were inspected without reusing implementation or secrets; actual current state is clearly separated from proposed behavior; queue, data, adapter, universal engine, provider and API contracts are defined; MV3/security/testing risks are documented. E0 is complete.

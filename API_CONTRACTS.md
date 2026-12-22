# API Contracts

All contracts are proposals, not existing extension endpoints. Independent local mock providers are used first. Contract version is explicit (`v1`) and payloads are runtime-validated; unknown fields are rejected where practical. Tenant identity and authentication are owned by the future backend, never inferred from browser content.

Proposed concepts: `GET /api/v1/extension/profile`; `GET /api/v1/extension/resumes`; `GET /api/v1/extension/knowledge`; `POST /api/v1/extension/knowledge`; `PATCH /api/v1/extension/knowledge/{id}`; `DELETE /api/v1/extension/knowledge/{id}`; `POST /api/v1/extension/applications`; `PATCH /api/v1/extension/applications/{id}`. Define pagination, error envelope, idempotency, consent, scopes, versioning, and deletion semantics before implementation. Never send provider credentials or local application-site credentials to this API.

Interfaces: `CandidateProfileProvider.getProfile()/getResumes()`; `AIAnswerProvider.generateAnswer()`; `ApplicationTracker.recordApplication()`; `KnowledgeProvider.searchAnswers()/saveAnswer()/updateAnswer()/deleteAnswer()`. Contract is provider-neutral and typed independently of transport.

Inspection found the neighboring Intern_Tracker repository uses a separate product API and tenant-scoped records, session/cookie authentication, private resume storage, and application lifecycle/timeline features. Its actual routes, auth flow, schema, CORS and extension suitability must be confirmed before integration. The proposed endpoints above are not verified existing routes. No discovery connector code is reused.

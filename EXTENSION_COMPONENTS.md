# Extension Components

| Component | Responsibility | Must not |
|---|---|---|
| Manifest and permission broker | Declare MV3 entrypoints; request minimal optional host access after user action | Request broad access without need |
| Service worker/message bus | Validate messages, coordinate tabs, providers, queue and approval gate | Assume it remains alive in memory |
| Content script manager | Run on granted tab, inspect application DOM, report page changes | access secrets or unrelated pages |
| Website analyzer | combine URL, verified page signatures and form evidence with confidence | infer ATS from employer name alone |
| ATS registry/adapters | detect supported platform and extract/interact through page DOM | claim adapter support based on a folder or domain only |
| Universal engine | detect canonical fields and fill/validate DOM forms as fallback | bypass gates or submit without approval |
| Confidence/mapping engine | map known fields deterministically and expose uncertainty | fabricate candidate facts |
| Profile manager | validate, edit, export and delete user-confirmed profile | assume discovery repository is a profile backend |
| Knowledge manager | classify, search, confirm, version, expire and delete answers | silently reuse sensitive/stale answers |
| AI manager | select one active configured provider, minimize requests, validate drafts | control browser or authorize submission |
| Queue manager | persist/recover prepare tasks and track tab lifecycle | treat preparation/queue start as submit consent |
| Submission manager | bind approval to app/revision; observe evidence and status | infer success from click alone |
| UI | show user-controlled status, mappings, errors, editable drafts and approval | show fabricated progress |
| Integration providers | expose versioned profile/resume/knowledge/tracker boundaries; mock first | hardcode existing backend assumptions |

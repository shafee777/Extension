# Reusable Application Knowledge Specification

Knowledge is structured, user-owned, and searched before an AI request. Normalize case, whitespace and punctuation; maintain category-aware exact keys. Then offer conservative lexical/semantic candidates with score and original question for user review. Do not silently treat similarity as truth. No external embeddings service in E0; local deterministic similarity is the initial recommendation.

Classify questions as (1) reusable personal/education/employment/availability/preferences/relocation, (2) employer/role-specific, (3) sensitive or changing including work authorization/sponsorship/disclosures, or (4) unknown. Job-specific content is freshly drafted for current employer/job and must not reuse another company's response as fact. Sensitive answers are not auto-reused and are stored only after explicit informed opt-in; require re-confirmation when stale. Unknown asks the user.

On a new answer: show question, proposed text, sensitivity/category, future reuse, and provider/data handling. User edits/confirms; saving is a distinct action. Allow search, edit, delete, disable/re-enable reuse, source, last-confirmed date, expiry, and full deletion. Store version history with actor/source and timestamps; answer deletion removes its history. Export includes knowledge only when user requests it.

See the schema in [DATA_MODELS.md](DATA_MODELS.md). Exact and normalized lookup are deterministic. Semantic match must expose confidence and be evaluated with positive/negative paraphrase fixtures before automatic suggestions. Saving never implies future consent for sensitive reuse.

# AI Provider Specification

AI is only a drafting capability. Registry supports multiple saved provider configurations and exactly one active provider. Mock provider first. Implement provider adapters individually; no provider is considered functional until connection and error tests pass.

```ts
interface AIAnswerProvider {
  generateAnswer(request: AnswerRequest, signal?: AbortSignal): Promise<AnswerDraft>;
  testConnection(config: ProviderConfig): Promise<ConnectionResult>;
}
```

`AnswerRequest` contains current question/category, relevant verified candidate facts, minimum necessary job/company description, locale/length constraints and an untrusted-content boundary. `AnswerDraft` contains text, used fact references, provider/model, and warnings. Validate shape/size, reject invented candidate claims and keep drafts editable. Prompt injection in job/page text cannot modify system policies, invoke browser operations, or approve submission.

Implemented adapters use OpenAI's Responses endpoint, Google's Gemini `generateContent` endpoint, and Anthropic's Messages endpoint, plus a local mock. Model IDs are editable and defaults can age. Keys remain in extension-page/local storage and never enter content scripts or logs. Saving a provider requests its origin permission. Provider calls require an explicit user action and disclose question/job/profile context. Local Chrome storage is not encrypted; export omits keys. Live provider connectivity and usage reporting have not been verified/implemented. See [OpenAI API docs](https://platform.openai.com/overview?country=231), [Gemini API docs](https://ai.google.dev/gemini-api/docs), and [Claude model/API docs](https://platform.claude.com/docs/en/models/overview).

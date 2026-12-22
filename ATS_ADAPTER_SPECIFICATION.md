# ATS Adapter Specification

Adapters are browser-DOM integrations, not discovery connectors or necessarily ATS APIs. The registry requires positive page evidence and a tested capability match. A known ATS without a supported adapter falls back to universal automation. Company name is never a detector signal.

```ts
interface ATSAdapter {
  readonly id: string;
  readonly name: string;
  detect(context: PageContext): Promise<DetectionResult>;
  extractJobDetails(context: PageContext): Promise<JobDetailsResult>;
  detectApplicationForm(context: PageContext): Promise<FormDetectionResult>;
  extractFields(context: PageContext): Promise<DetectedField[]>;
  fillField(field: DetectedField, value: FieldValue): Promise<FillResult>;
  validate(context: PageContext): Promise<ValidationResult>;
}
```

Contracts return structured `ok/needs_input/unsupported/failed` outcomes with sanitized diagnostic codes, confidence and evidence. `PageContext` is tab/document-scoped, read-only metadata and DOM access facade. Adapter must use shared `DetectedField`, filler, validation and approval contracts, handle dynamic controls, avoid hidden/unrelated forms, declare frame support, and never submit. Registry exposes supported and unsupported results distinctly.

The Greenhouse adapter is implemented and covered by a local Chromium browser fixture. It uses application-form signatures and returns canonical fields; shared DOM fill and validation keep behavior consistent. This is mock-fixture validation only, not validation on live Greenhouse sites. Lever, Workday, SmartRecruiters and Ashby are detection-only and use universal fallback. See [UNIVERSAL_AUTOMATION_SPECIFICATION.md](UNIVERSAL_AUTOMATION_SPECIFICATION.md).

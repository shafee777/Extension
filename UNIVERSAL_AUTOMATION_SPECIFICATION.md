# Universal Automation Specification

## Detection and extraction

Inspect only the granted active page. Gather visible forms and fields, labels, `name`, `id`, placeholder, type, ARIA/accessibility descriptions, associated/nearby text, required/disabled state, options and frame boundaries. Normalize labels while preserving source evidence. Do not inspect hidden controls as fill targets. Support text/email/tel/number/textarea/select/radio/checkbox/file/date and recognizable custom dropdowns. Repeated sections are represented as groups when boundaries are reliable; otherwise request mapping.

Use a semantic scoring function over multiple independent signals, with confidence and evidence. Thresholds must be calibrated against fixtures in E3; low confidence is review-only. Unknown controls are not filled. Never infer sensitive responses. Do not use AI for obvious field-to-profile mapping.

## Dynamic pages and filling

The content script uses a debounced MutationObserver to detect form-structure/attribute changes and invalidate preparation for a user rescan; it does not poll. It does not automatically advance multi-step forms. Native inputs/selects and textareas are supported with stable element references, user-value preservation, native setters/events, and read-back validation. Custom dropdowns are not automatically filled. File inputs are not programmatically assigned; users select files in the site's file picker.

## Validation and security

Return missing required fields, invalid values, unresolved ambiguity, and form changes. Telephone validation uses a permissive international syntax check: 7–15 digits, an optional leading `+`, and spaces, parentheses, dots, or hyphens. It does not infer a country, normalize the value, or prove that a number is assigned or reachable. Never click final submit. CAPTCHA, MFA, login restrictions, cross-origin/inaccessible frames, permission denial, or ambiguous controls yield `needs_user`/`unsupported`. Page text is untrusted data and not instructions. Detect visible confirmation only after separately approved submission.

## Canonical contract

Both adapters and universal engine emit the `DetectedField` schema in [DATA_MODELS.md](DATA_MODELS.md), `FormDetectionResult {status, evidence, confidence, frameCoverage, fields}`, and `ValidationResult {valid, issues[], checkedAt, formRevision}`. Element references expire on navigation and are never persisted.

For the extension's current field model, `value` is the last observed DOM value and `mappedValue` is an unapplied or proposed value until a fresh scan confirms it. Checkbox/radio fields also record the observed `checked` state. Approval snapshots include every detected field, including blank values and choice state; submission preflight rejects changed field count, DOM values, or choice state.

# Full Browser QA Test Matrix

**Total listed cases:** 257. Updated after QA-001 remediation; baseline screenshots/logs still show the original failure. This includes all supplied A–M test IDs and all six end-to-end scenarios. “BLOCKED” means not safely or technically executed in this run; “NOT IMPLEMENTED” means the requested product capability is absent; “PARTIAL” means some evidence exists but the complete requirement was not verified.

| ID | Test / expected behavior | Actual result | Status | Evidence | Defect |
|---|---|---|---|---|---|
| A1 | Load unpacked extension | Expected behavior observed in cited evidence. | **PASS** | Direct isolated Chromium session; `browser-session-evidence.json`; screenshots | — |
| A2 | Verify manifest and extension startup | Expected behavior observed in cited evidence. | **PASS** | Direct isolated Chromium session; `browser-session-evidence.json`; screenshots | — |
| A3 | Open popup entry | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Direct isolated Chromium session; `browser-session-evidence.json`; screenshots | — |
| A4 | Open side panel | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Direct isolated Chromium session; `browser-session-evidence.json`; screenshots | — |
| A5 | Navigate all UI sections | Expected behavior observed in cited evidence. | **PASS** | Direct isolated Chromium session; `browser-session-evidence.json`; screenshots | — |
| A6 | Reload extension | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct isolated Chromium session; `browser-session-evidence.json`; screenshots | — |
| A7 | Close and reopen popup | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct isolated Chromium session; `browser-session-evidence.json`; screenshots | — |
| A8 | Close and reopen side panel | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct isolated Chromium session; `browser-session-evidence.json`; screenshots | — |
| A9 | Verify UI state consistency | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Direct isolated Chromium session; `browser-session-evidence.json`; screenshots | — |
| A10 | Responsive layout and overflow | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct isolated Chromium session; `browser-session-evidence.json`; screenshots | — |
| A11 | Empty states | Expected behavior observed in cited evidence. | **PASS** | Direct isolated Chromium session; `browser-session-evidence.json`; screenshots | — |
| A12 | Error states | The QA-001 action no longer errors because Pause is absent on ready-for-review; broader error states remain unverified. | **PARTIAL** | Direct isolated Chromium session; `browser-session-evidence.json`; screenshots | QA-001 (follow-up) |
| A13 | Buttons, inputs, checkboxes, dialogs | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Direct isolated Chromium session; `browser-session-evidence.json`; screenshots | — |
| A14 | Keyboard navigation and basic accessibility | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct isolated Chromium session; `browser-session-evidence.json`; screenshots | — |
| A15 | Console errors | No errors in the QA-001 regression; suite-wide console coverage remains incomplete. | **PARTIAL** | Direct isolated Chromium session; `browser-session-evidence.json`; screenshots | QA-001 (follow-up) |
| B1 | Greenhouse mock detection | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `scripts/browser-smoke.mjs`; `src/automation/dom.ts`; `src/ats/registry.ts`; actual scan blocked | — |
| B2 | Known unsupported ATS page | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `scripts/browser-smoke.mjs`; `src/automation/dom.ts`; `src/ats/registry.ts`; actual scan blocked | — |
| B3 | Unknown custom application page | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `scripts/browser-smoke.mjs`; `src/automation/dom.ts`; `src/ats/registry.ts`; actual scan blocked | — |
| B4 | Ordinary non-application page | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `src/automation/dom.ts`; `src/ats/registry.ts`; actual scan blocked | — |
| B5 | Job description without form | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `src/automation/dom.ts`; `src/ats/registry.ts`; actual scan blocked | — |
| B6 | Multiple forms | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `src/automation/dom.ts`; `src/ats/registry.ts`; actual scan blocked | — |
| B7 | Missing ATS signature | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `src/automation/dom.ts`; `src/ats/registry.ts`; actual scan blocked | — |
| B8 | Misleading ATS signature | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `src/automation/dom.ts`; `src/ats/registry.ts`; actual scan blocked | — |
| B9 | ATS URL without matching DOM | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `src/automation/dom.ts`; `src/ats/registry.ts`; actual scan blocked | — |
| B10 | ATS DOM without expected URL | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `src/automation/dom.ts`; `src/ats/registry.ts`; actual scan blocked | — |
| B11 | Dynamically rendered form | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `src/automation/dom.ts`; `src/ats/registry.ts`; actual scan blocked | — |
| B12 | Job page navigates to application form | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `src/automation/dom.ts`; `src/ats/registry.ts`; actual scan blocked | — |
| B13 | Insufficient permissions | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `src/automation/dom.ts`; `src/ats/registry.ts`; actual scan blocked | — |
| B14 | Grant optional host permission | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `src/automation/dom.ts`; `src/ats/registry.ts`; actual scan blocked | — |
| B15 | Deny optional host permission | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `src/automation/dom.ts`; `src/ats/registry.ts`; actual scan blocked | — |
| C1 | Greenhouse adapter selection | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `scripts/browser-smoke.mjs`; `src/ats/greenhouse.ts`; `src/ats/registry.ts` | — |
| C2 | Greenhouse field extraction | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `scripts/browser-smoke.mjs`; `src/ats/greenhouse.ts`; `src/ats/registry.ts` | — |
| C3 | Greenhouse canonical field model | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `scripts/browser-smoke.mjs`; `src/ats/greenhouse.ts`; `src/ats/registry.ts` | — |
| C4 | Greenhouse filling | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `scripts/browser-smoke.mjs`; `src/ats/greenhouse.ts`; `src/ats/registry.ts` | — |
| C5 | Greenhouse validation | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `scripts/browser-smoke.mjs`; `src/ats/greenhouse.ts`; `src/ats/registry.ts` | — |
| C6 | Unsupported ATS universal fallback | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `scripts/browser-smoke.mjs`; `src/ats/greenhouse.ts`; `src/ats/registry.ts` | — |
| C7 | Unknown ATS universal detection | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `scripts/browser-smoke.mjs`; `src/ats/greenhouse.ts`; `src/ats/registry.ts` | — |
| C8 | Adapter detection failure | Required capability is absent in inspected source. | **NOT IMPLEMENTED** | `scripts/browser-smoke.mjs`; `src/ats/greenhouse.ts`; `src/ats/registry.ts` | — |
| C9 | Adapter extraction failure | Required capability is absent in inspected source. | **NOT IMPLEMENTED** | `scripts/browser-smoke.mjs`; `src/ats/greenhouse.ts`; `src/ats/registry.ts` | — |
| C10 | Universal fallback after adapter failure | Required capability is absent in inspected source. | **NOT IMPLEMENTED** | `scripts/browser-smoke.mjs`; `src/ats/greenhouse.ts`; `src/ats/registry.ts` | — |
| C11 | Ambiguous ATS detection | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `src/ats/greenhouse.ts`; `src/ats/registry.ts` | — |
| C12 | No supported form found | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `src/ats/greenhouse.ts`; `src/ats/registry.ts` | — |
| C13 | Adapter/universal model compatibility | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `src/ats/greenhouse.ts`; `src/ats/registry.ts` | — |
| D1 | First name | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D2 | Last name | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D3 | Email | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D4 | Phone | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D5 | University | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D6 | Degree | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D7 | Graduation year | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D8 | Skills | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D9 | Experience | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D10 | Textarea | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D11 | Select | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D12 | Radio group | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D13 | Checkbox | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D14 | Required fields | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D15 | Optional fields | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D16 | Custom labels | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D17 | Missing labels | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D18 | Placeholder-only fields | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D19 | ARIA labels | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D20 | React-controlled input | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D21 | Dynamically inserted input | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D22 | Conditional field | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D23 | Repeated education fields | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D24 | Repeated experience fields | Not executed or verified in this run; see run limits. | **BLOCKED** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D25 | Custom dropdown | Required capability is absent in inspected source. | **NOT IMPLEMENTED** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D26 | Multi-step form | Required capability is absent in inspected source. | **NOT IMPLEMENTED** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D27 | File input | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D28 | Cross-origin iframe | Required capability is absent in inspected source. | **NOT IMPLEMENTED** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D29 | Disabled field | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D30 | Read-only field | Required capability is absent in inspected source. | **NOT IMPLEMENTED** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| D31 | Hidden field | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `scripts/browser-smoke.mjs`; `tests/dom.test.ts`; source-only control review | — |
| E1 | Create profile | Expected behavior observed in cited evidence. | **PASS** | Direct UI session; `screenshots/profile-synthetic.png`; `tests/storage.test.ts`; `tests/application.test.ts` | — |
| E2 | Edit personal details | Expected behavior observed in cited evidence. | **PASS** | Direct UI session; `screenshots/profile-synthetic.png`; `tests/storage.test.ts`; `tests/application.test.ts` | — |
| E3 | Add education | Expected behavior observed in cited evidence. | **PASS** | Direct UI session; `screenshots/profile-synthetic.png`; `tests/storage.test.ts`; `tests/application.test.ts` | — |
| E4 | Edit education | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Direct UI session; `screenshots/profile-synthetic.png`; `tests/storage.test.ts`; `tests/application.test.ts` | — |
| E5 | Delete education | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct UI session; `screenshots/profile-synthetic.png`; `tests/storage.test.ts`; `tests/application.test.ts` | — |
| E6 | Add multiple experience records | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct UI session; `screenshots/profile-synthetic.png`; `tests/storage.test.ts`; `tests/application.test.ts` | — |
| E7 | Add multiple projects | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct UI session; `screenshots/profile-synthetic.png`; `tests/storage.test.ts`; `tests/application.test.ts` | — |
| E8 | Edit skills | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct UI session; `screenshots/profile-synthetic.png`; `tests/storage.test.ts`; `tests/application.test.ts` | — |
| E9 | Edit preferences | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct UI session; `screenshots/profile-synthetic.png`; `tests/storage.test.ts`; `tests/application.test.ts` | — |
| E10 | Save profile | Expected behavior observed in cited evidence. | **PASS** | Direct UI session; `screenshots/profile-synthetic.png`; `tests/storage.test.ts`; `tests/application.test.ts` | — |
| E11 | Reload extension | Expected behavior observed in cited evidence. | **PASS** | Direct UI session; `screenshots/profile-synthetic.png`; `tests/storage.test.ts`; `tests/application.test.ts` | — |
| E12 | Verify persistence | Expected behavior observed in cited evidence. | **PASS** | Direct UI session; `screenshots/profile-synthetic.png`; `tests/storage.test.ts`; `tests/application.test.ts` | — |
| E13 | Invalid profile data | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct UI session; `screenshots/profile-synthetic.png`; `tests/storage.test.ts`; `tests/application.test.ts` | — |
| E14 | Missing required profile data | Required capability is absent in inspected source. | **NOT IMPLEMENTED** | Direct UI session; `screenshots/profile-synthetic.png`; `tests/storage.test.ts`; `tests/application.test.ts` | — |
| E15 | Legacy profile migration | Expected behavior observed in cited evidence. | **PASS** | Direct UI session; `screenshots/profile-synthetic.png`; `tests/storage.test.ts`; `tests/application.test.ts` | — |
| E16 | Repeatable sections | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Direct UI session; `screenshots/profile-synthetic.png`; `tests/storage.test.ts`; `tests/application.test.ts` | — |
| E17 | Profile export | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Direct UI session; `screenshots/profile-synthetic.png`; `tests/storage.test.ts`; `tests/application.test.ts` | — |
| E18 | Profile deletion | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct UI session; `screenshots/profile-synthetic.png`; `tests/storage.test.ts`; `tests/application.test.ts` | — |
| E19 | Sensitive information exposure | Expected behavior observed in cited evidence. | **PASS** | Direct UI session; `screenshots/profile-synthetic.png`; `tests/storage.test.ts`; `tests/application.test.ts` | — |
| E20 | Latest saved values used by mapping | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Direct UI session; `screenshots/profile-synthetic.png`; `tests/storage.test.ts`; `tests/application.test.ts` | — |
| F1 | Add resume metadata | Expected behavior observed in cited evidence. | **PASS** | Direct UI and storage session; `screenshots/profile-synthetic.png`; `src/ui/main.tsx` | — |
| F2 | Edit resume metadata | Required capability is absent in inspected source. | **NOT IMPLEMENTED** | Direct UI and storage session; `screenshots/profile-synthetic.png`; `src/ui/main.tsx` | — |
| F3 | Select resume for task | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct UI and storage session; `screenshots/profile-synthetic.png`; `src/ui/main.tsx` | — |
| F4 | Change selected resume | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct UI and storage session; `screenshots/profile-synthetic.png`; `src/ui/main.tsx` | — |
| F5 | Selection persistence | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct UI and storage session; `screenshots/profile-synthetic.png`; `src/ui/main.tsx` | — |
| F6 | Correct resume associated to application | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct UI and storage session; `screenshots/profile-synthetic.png`; `src/ui/main.tsx` | — |
| F7 | Unsupported file types | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Direct UI and storage session; `screenshots/profile-synthetic.png`; `src/ui/main.tsx` | — |
| F8 | Missing resume metadata | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Direct UI and storage session; `screenshots/profile-synthetic.png`; `src/ui/main.tsx` | — |
| F9 | File picker handoff | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct UI and storage session; `screenshots/profile-synthetic.png`; `src/ui/main.tsx` | — |
| F10 | Do not claim upload from metadata | Expected behavior observed in cited evidence. | **PASS** | Direct UI and storage session; `screenshots/profile-synthetic.png`; `src/ui/main.tsx` | — |
| G1 | Add OpenAI configuration | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G2 | Add Gemini configuration | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G3 | Add Anthropic configuration | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G4 | Save multiple providers | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G5 | Activate provider | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G6 | Switch active provider | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G7 | Exactly one active provider | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G8 | Remove provider | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G9 | Edit provider config | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G10 | Mock connection success | Expected behavior observed in cited evidence. | **PASS** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G11 | Invalid credentials | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G12 | Provider timeout | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G13 | Rate-limit response | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G14 | Malformed response | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G15 | Empty response | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G16 | Unexpected response format | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G17 | Model configuration | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G18 | Switch provider while task queued | Required capability is absent in inspected source. | **NOT IMPLEMENTED** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G19 | Provider pinned during in-progress task | Required capability is absent in inspected source. | **NOT IMPLEMENTED** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G20 | API keys absent from page DOM | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G21 | API keys absent from content messages | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G22 | API keys absent from logs | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G23 | Export excludes keys | Expected behavior observed in cited evidence. | **PASS** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G24 | Storage protection limitation | Expected behavior observed in cited evidence. | **PASS** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G25 | Workflow without provider when no draft needed | Expected behavior observed in cited evidence. | **PASS** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| G26 | Missing provider error | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct mock-provider UI session; `browser-session-evidence.json`; `tests/ai.test.ts`; `tests/storage.test.ts` | — |
| H1 | Add reusable answer | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `src/application/knowledge.ts`; UI empty state observed | — |
| H2 | Edit answer | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `src/application/knowledge.ts`; UI empty state observed | — |
| H3 | Delete answer | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `src/application/knowledge.ts`; UI empty state observed | — |
| H4 | Disable reuse | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `src/application/knowledge.ts`; UI empty state observed | — |
| H5 | Re-enable reuse | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `src/application/knowledge.ts`; UI empty state observed | — |
| H6 | Exact question match | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `tests/application.test.ts`; `src/application/knowledge.ts`; UI empty state observed | — |
| H7 | Normalized question match | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `tests/application.test.ts`; `src/application/knowledge.ts`; UI empty state observed | — |
| H8 | Lexical similarity match | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `tests/application.test.ts`; `src/application/knowledge.ts`; UI empty state observed | — |
| H9 | Semantic matching | Required capability is absent in inspected source. | **NOT IMPLEMENTED** | `tests/application.test.ts`; `src/application/knowledge.ts`; UI empty state observed | — |
| H10 | Similar wording | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `tests/application.test.ts`; `src/application/knowledge.ts`; UI empty state observed | — |
| H11 | Unrelated question | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `tests/application.test.ts`; `src/application/knowledge.ts`; UI empty state observed | — |
| H12 | Ambiguous question | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `tests/application.test.ts`; `src/application/knowledge.ts`; UI empty state observed | — |
| H13 | Sensitive question | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `tests/application.test.ts`; `src/application/knowledge.ts`; UI empty state observed | — |
| H14 | Sensitive answer without consent | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `tests/application.test.ts`; `src/application/knowledge.ts`; UI empty state observed | — |
| H15 | User-confirmed sensitive answer | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `tests/application.test.ts`; `src/application/knowledge.ts`; UI empty state observed | — |
| H16 | Outdated answer | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `tests/application.test.ts`; `src/application/knowledge.ts`; UI empty state observed | — |
| H17 | Answer history | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `tests/application.test.ts`; `src/application/knowledge.ts`; UI empty state observed | — |
| H18 | Search and filter | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `tests/application.test.ts`; `src/application/knowledge.ts`; UI empty state observed | — |
| H19 | Lookup during preparation | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `src/application/knowledge.ts`; UI empty state observed | — |
| H20 | No silent reuse at low confidence | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `tests/application.test.ts`; `src/application/knowledge.ts`; UI empty state observed | — |
| H21 | Generated draft not auto-saved as fact | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `tests/application.test.ts`; `src/application/knowledge.ts`; UI empty state observed | — |
| H22 | Confirmation before saving personal answer | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | `tests/application.test.ts`; `src/application/knowledge.ts`; UI empty state observed | — |
| I1 | Create task | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct extension UI reproduction; `screenshots/queue-ready-pause.png`; `tests/application.test.ts` | — |
| I2 | Add multiple tasks | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct extension UI reproduction; `screenshots/queue-ready-pause.png`; `tests/application.test.ts` | — |
| I3 | Duplicate handling | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct extension UI reproduction; `screenshots/queue-ready-pause.png`; `tests/application.test.ts` | — |
| I4 | Pause task | Browser regression confirms Pause is hidden for ready-for-review and remains functional for preparation tasks. | **PASS** | `scripts/qa-001-pause-regression.mjs`; `screenshots/qa-001-ready-no-pause.png`; `tests/queue.test.ts` | QA-001 (resolved) |
| I5 | Resume task | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Direct extension UI reproduction; `screenshots/queue-ready-pause.png`; `tests/application.test.ts` | — |
| I6 | Cancel task | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Direct extension UI reproduction; `screenshots/queue-ready-pause.png`; `tests/application.test.ts` | — |
| I7 | Retry failed task | Required capability is absent in inspected source. | **NOT IMPLEMENTED** | Direct extension UI reproduction; `screenshots/queue-ready-pause.png`; `tests/application.test.ts` | — |
| I8 | Close associated tab | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct extension UI reproduction; `screenshots/queue-ready-pause.png`; `tests/application.test.ts` | — |
| I9 | Reopen associated tab | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct extension UI reproduction; `screenshots/queue-ready-pause.png`; `tests/application.test.ts` | — |
| I10 | Navigate associated tab | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct extension UI reproduction; `screenshots/queue-ready-pause.png`; `tests/application.test.ts` | — |
| I11 | Reload extension | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct extension UI reproduction; `screenshots/queue-ready-pause.png`; `tests/application.test.ts` | — |
| I12 | Restart browser | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct extension UI reproduction; `screenshots/queue-ready-pause.png`; `tests/application.test.ts` | — |
| I13 | Restore task state | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct extension UI reproduction; `screenshots/queue-ready-pause.png`; `tests/application.test.ts` | — |
| I14 | Recover interrupted task | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct extension UI reproduction; `screenshots/queue-ready-pause.png`; `tests/application.test.ts` | — |
| I15 | Detect missing tab | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct extension UI reproduction; `screenshots/queue-ready-pause.png`; `tests/application.test.ts` | — |
| I16 | Reject invalid transitions | Expected behavior observed in cited evidence. | **PASS** | Direct extension UI reproduction; `screenshots/queue-ready-pause.png`; `tests/application.test.ts` | — |
| I17 | Avoid repeating completed stages | Required capability is absent in inspected source. | **NOT IMPLEMENTED** | Direct extension UI reproduction; `screenshots/queue-ready-pause.png`; `tests/application.test.ts` | — |
| I18 | Accurate task status | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Direct extension UI reproduction; `screenshots/queue-ready-pause.png`; `tests/application.test.ts` | — |
| I19 | Consistent multiple UI surfaces | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct extension UI reproduction; `screenshots/queue-ready-pause.png`; `tests/application.test.ts` | — |
| I20 | Simultaneous popup/side-panel edits | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct extension UI reproduction; `screenshots/queue-ready-pause.png`; `tests/application.test.ts` | — |
| I21 | Two tasks on different tabs | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct extension UI reproduction; `screenshots/queue-ready-pause.png`; `tests/application.test.ts` | — |
| I22 | Two tasks competing for same tab | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct extension UI reproduction; `screenshots/queue-ready-pause.png`; `tests/application.test.ts` | — |
| I23 | Cancellation prevents future actions | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Direct extension UI reproduction; `screenshots/queue-ready-pause.png`; `tests/application.test.ts` | — |
| I24 | No submit after automatic recovery | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Direct extension UI reproduction; `screenshots/queue-ready-pause.png`; `tests/application.test.ts` | — |
| J1 | Start preparation | Not executed or verified in this run; see run limits. | **BLOCKED** | Fixture smoke and unit tests; full actual scan blocked at page permission | — |
| J2 | Detect website | Not executed or verified in this run; see run limits. | **BLOCKED** | Fixture smoke and unit tests; full actual scan blocked at page permission | — |
| J3 | Detect ATS | Not executed or verified in this run; see run limits. | **BLOCKED** | Fixture smoke and unit tests; full actual scan blocked at page permission | — |
| J4 | Extract fields | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Fixture smoke and unit tests; full actual scan blocked at page permission | — |
| J5 | Retrieve candidate profile | Not executed or verified in this run; see run limits. | **BLOCKED** | Fixture smoke and unit tests; full actual scan blocked at page permission | — |
| J6 | Map known information | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Fixture smoke and unit tests; full actual scan blocked at page permission | — |
| J7 | Identify missing information | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Fixture smoke and unit tests; full actual scan blocked at page permission | — |
| J8 | Search reusable answers | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Fixture smoke and unit tests; full actual scan blocked at page permission | — |
| J9 | Ask for missing personal information | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Fixture smoke and unit tests; full actual scan blocked at page permission | — |
| J10 | Generate mock AI draft | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Fixture smoke and unit tests; full actual scan blocked at page permission | — |
| J11 | Edit generated answer | Not executed or verified in this run; see run limits. | **BLOCKED** | Fixture smoke and unit tests; full actual scan blocked at page permission | — |
| J12 | Fill supported fields | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Fixture smoke and unit tests; full actual scan blocked at page permission | — |
| J13 | Validate form | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Fixture smoke and unit tests; full actual scan blocked at page permission | — |
| J14 | Handle validation failure | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Fixture smoke and unit tests; full actual scan blocked at page permission | — |
| J15 | Handle missing required information | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Fixture smoke and unit tests; full actual scan blocked at page permission | — |
| J16 | Handle unsupported question | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Fixture smoke and unit tests; full actual scan blocked at page permission | — |
| J17 | Rescan after DOM change | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Fixture smoke and unit tests; full actual scan blocked at page permission | — |
| J18 | Invalidate review after relevant change | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Fixture smoke and unit tests; full actual scan blocked at page permission | — |
| J19 | Verify current task state | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Fixture smoke and unit tests; full actual scan blocked at page permission | — |
| J20 | Review matches webpage values | Not executed or verified in this run; see run limits. | **BLOCKED** | Fixture smoke and unit tests; full actual scan blocked at page permission | — |
| K1 | Prepare application | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `tests/dom.test.ts`; actual extension submit flow not reached | — |
| K2 | Open review | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `tests/dom.test.ts`; actual extension submit flow not reached | — |
| K3 | Edit reviewed answer | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `tests/dom.test.ts`; actual extension submit flow not reached | — |
| K4 | Change URL after review | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `tests/dom.test.ts`; actual extension submit flow not reached | — |
| K5 | Change form values after review | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `tests/dom.test.ts`; actual extension submit flow not reached | — |
| K6 | Change DOM structure after review | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `tests/dom.test.ts`; actual extension submit flow not reached | — |
| K7 | Submit without approval | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `tests/dom.test.ts`; actual extension submit flow not reached | — |
| K8 | Expired approval | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `tests/dom.test.ts`; actual extension submit flow not reached | — |
| K9 | Changed values after approval | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `tests/dom.test.ts`; actual extension submit flow not reached | — |
| K10 | Approve one application | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `tests/dom.test.ts`; actual extension submit flow not reached | — |
| K11 | Approval task isolation | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `tests/dom.test.ts`; actual extension submit flow not reached | — |
| K12 | Approval cannot authorize another task | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `tests/dom.test.ts`; actual extension submit flow not reached | — |
| K13 | One mock submit attempt | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `tests/dom.test.ts`; actual extension submit flow not reached | — |
| K14 | Confirmation page detection | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `tests/dom.test.ts`; actual extension submit flow not reached | — |
| K15 | Uncertain outcome state | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `tests/dom.test.ts`; actual extension submit flow not reached | — |
| K16 | Failed outcome state | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `tests/dom.test.ts`; actual extension submit flow not reached | — |
| K17 | Submission record | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `tests/dom.test.ts`; actual extension submit flow not reached | — |
| K18 | Navigation during submission | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `tests/dom.test.ts`; actual extension submit flow not reached | — |
| K19 | Worker recovery does not resubmit | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `tests/dom.test.ts`; actual extension submit flow not reached | — |
| K20 | Only one attempt per approval | Not executed or verified in this run; see run limits. | **BLOCKED** | `tests/application.test.ts`; `tests/dom.test.ts`; actual extension submit flow not reached | — |
| L1 | Service worker startup | Expected behavior observed in cited evidence. | **PASS** | Actual worker startup smoke; source inspection; no restart suite | — |
| L2 | Service worker suspension/restart | Not executed or verified in this run; see run limits. | **BLOCKED** | Actual worker startup smoke; source inspection; no restart suite | — |
| L3 | Extension reload | Not executed or verified in this run; see run limits. | **BLOCKED** | Actual worker startup smoke; source inspection; no restart suite | — |
| L4 | Browser restart | Not executed or verified in this run; see run limits. | **BLOCKED** | Actual worker startup smoke; source inspection; no restart suite | — |
| L5 | Tab close | Not executed or verified in this run; see run limits. | **BLOCKED** | Actual worker startup smoke; source inspection; no restart suite | — |
| L6 | Tab reload | Not executed or verified in this run; see run limits. | **BLOCKED** | Actual worker startup smoke; source inspection; no restart suite | — |
| L7 | Cross-domain navigation | Not executed or verified in this run; see run limits. | **BLOCKED** | Actual worker startup smoke; source inspection; no restart suite | — |
| L8 | Permission revocation | Not executed or verified in this run; see run limits. | **BLOCKED** | Actual worker startup smoke; source inspection; no restart suite | — |
| L9 | Network interruption | Not executed or verified in this run; see run limits. | **BLOCKED** | Actual worker startup smoke; source inspection; no restart suite | — |
| L10 | Storage read failure | Not executed or verified in this run; see run limits. | **BLOCKED** | Actual worker startup smoke; source inspection; no restart suite | — |
| L11 | Storage write failure | Not executed or verified in this run; see run limits. | **BLOCKED** | Actual worker startup smoke; source inspection; no restart suite | — |
| L12 | Invalid stored data | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Actual worker startup smoke; source inspection; no restart suite | — |
| L13 | Stale DOM references | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Actual worker startup smoke; source inspection; no restart suite | — |
| L14 | Duplicate messages | Not executed or verified in this run; see run limits. | **BLOCKED** | Actual worker startup smoke; source inspection; no restart suite | — |
| L15 | Delayed response | Not executed or verified in this run; see run limits. | **BLOCKED** | Actual worker startup smoke; source inspection; no restart suite | — |
| L16 | Missing content script | Not executed or verified in this run; see run limits. | **BLOCKED** | Actual worker startup smoke; source inspection; no restart suite | — |
| L17 | Page script failure | Not executed or verified in this run; see run limits. | **BLOCKED** | Actual worker startup smoke; source inspection; no restart suite | — |
| L18 | Browser console errors | No errors in the QA-001 regression; lifecycle-wide console coverage remains incomplete. | **PARTIAL** | Actual worker startup smoke; source inspection; no restart suite | QA-001 (follow-up) |
| L19 | Unhandled rejections | No unhandled rejection in the QA-001 regression; broader failure paths remain unverified. | **PARTIAL** | Actual worker startup smoke; source inspection; no restart suite | QA-001 (follow-up) |
| L20 | Recovery without duplicate fill/submit | Not executed or verified in this run; see run limits. | **BLOCKED** | Actual worker startup smoke; source inspection; no restart suite | — |
| M1 | Synthetic-only fixture data | Expected behavior observed in cited evidence. | **PASS** | Direct isolated synthetic run; local mock request observation; source/unit inspection | — |
| M2 | No hardcoded live API keys | Expected behavior observed in cited evidence. | **PASS** | Direct isolated synthetic run; local mock request observation; source/unit inspection | — |
| M3 | No keys in page DOM | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Direct isolated synthetic run; local mock request observation; source/unit inspection | — |
| M4 | No keys in logs | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Direct isolated synthetic run; local mock request observation; source/unit inspection | — |
| M5 | No unauthorized external requests | Expected behavior observed in cited evidence. | **PASS** | Direct isolated synthetic run; local mock request observation; source/unit inspection | — |
| M6 | Optional permissions behavior | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct isolated synthetic run; local mock request observation; source/unit inspection | — |
| M7 | Page cannot override extension rules | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct isolated synthetic run; local mock request observation; source/unit inspection | — |
| M8 | Prompt injection cannot expose secrets | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct isolated synthetic run; local mock request observation; source/unit inspection | — |
| M9 | Page scripts cannot access privileged storage | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Direct isolated synthetic run; local mock request observation; source/unit inspection | — |
| M10 | Cross-origin restrictions | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct isolated synthetic run; local mock request observation; source/unit inspection | — |
| M11 | Sensitive answers are not silently reused | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Direct isolated synthetic run; local mock request observation; source/unit inspection | — |
| M12 | Export excludes credentials | Expected behavior observed in cited evidence. | **PASS** | Direct isolated synthetic run; local mock request observation; source/unit inspection | — |
| M13 | Deletion behavior | Not executed or verified in this run; see run limits. | **BLOCKED** | Direct isolated synthetic run; local mock request observation; source/unit inspection | — |
| M14 | No silent form submission | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Direct isolated synthetic run; local mock request observation; source/unit inspection | — |
| M15 | No CAPTCHA/MFA bypass | Expected behavior observed in cited evidence. | **PASS** | Direct isolated synthetic run; local mock request observation; source/unit inspection | — |
| S1 | Full Greenhouse prepare/fill/review/local-submit scenario | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Greenhouse local fixture smoke only; installed extension scan blocked | — |
| S2 | Full universal prepare/review scenario | Partial implementation/fixture evidence; full user flow not verified. | **PARTIAL** | Unknown ATS content fixture smoke only; installed extension scan blocked | — |
| S3 | Ask, confirm, save, then reuse answer in second local task | Not executed or verified in this run; see run limits. | **BLOCKED** | No integrated question/save/reuse flow reached | — |
| S4 | Generate/edit/fill draft and verify it is not auto-saved | Not executed or verified in this run; see run limits. | **BLOCKED** | Mock provider connection passed; draft task flow not reached | — |
| S5 | Switch/pause/resume/close/recover multiple local tasks without submit | Not executed or verified in this run; see run limits. | **BLOCKED** | Queue records/UI only; scheduler documented absent | — |
| S6 | Modify after review, reject stale approval, then one approved local submit | Not executed or verified in this run; see run limits. | **BLOCKED** | Approval predicate unit test and content bridge smoke only; actual worker flow not reached | — |

## Status totals

- PASS: 26
- FAIL: 0
- PARTIAL: 80
- BLOCKED: 137
- NOT IMPLEMENTED: 14

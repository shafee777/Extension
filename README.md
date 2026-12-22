# Intern Tracker AI Apply

Standalone Chrome Manifest V3 application assistant. It detects and prepares application forms from user-confirmed profile information, saved answers, and optional BYOK AI drafts. Every final submission requires a separate user approval.

## Run locally

Requirements: Node.js 20+ and Chrome 116+.

```powershell
npm install
npm run build
```

In Chrome, open `chrome://extensions`, enable Developer mode, choose **Load unpacked**, and select this project's `dist` folder. Click the extension icon; its popup is the compact entry point, and **Open side panel** expands the same application UI. Choose **Scan application** to request access to the current site. Scanning never submits the form.

The first run has a blank local candidate profile and a deterministic mock AI provider. Add verified profile data before scanning. To use a real provider, enter an API key in AI settings and grant the requested provider origin. Chrome local storage is not encrypted; use provider-side key limits and remove keys you no longer need.

## Verify

```powershell
npm test
npm run test:browser
```

`npm run test:browser` builds the extension and exercises the packaged UI and content script against local fixtures in Chromium. A local install smoke test was also run with `node scripts/installed-extension-smoke.mjs` in the development environment.

## Current implementation

The local build includes the popup/side-panel UI, page permission flow, universal field detection/fill/validation, a Greenhouse DOM adapter, structured local profile and answer storage, mock/OpenAI/Gemini/Claude providers, persistent queue records, and approval-gated submission evidence. Adapter coverage, multi-step form handling, queue scheduling, resume upload, and real provider calls have documented limitations; see [CURRENT_IMPLEMENTATION_STATUS.md](CURRENT_IMPLEMENTATION_STATUS.md).

## Documentation

See [PRD.md](PRD.md), [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md), [PRODUCT_WORKFLOW.md](PRODUCT_WORKFLOW.md), [SECURITY_AND_PRIVACY.md](SECURITY_AND_PRIVACY.md), and the milestone table in [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md). The separate Intern Tracker backend is not required or connected.

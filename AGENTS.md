# Agent Instructions

## Project boundary

This directory is the independent Intern Tracker AI Apply Chrome extension. Do not modify or depend on the neighboring `Intern_Tracker` project unless the user explicitly asks for an integration task. Do not inspect credentials or candidate data from neighboring projects. Existing backend route proposals are not evidence of implemented endpoints.

## Workflow

1. Read `CURRENT_IMPLEMENTATION_STATUS.md`, `DECISIONS_AND_ASSUMPTIONS.md`, and the milestone-relevant specs before editing.
2. The user explicitly authorized implementation through E11 after E0. Work milestone by milestone and keep code/tests/docs aligned. Treat this authorization as covering the approved E0 architecture and the E1–E11 implementation tasks in this session.
3. For each milestone, state intended changes, boundaries, acceptance criteria, and material risks in the implementation report. Do not silently change approved architecture or privacy behavior.
4. Validate external/page/AI messages and data. Prefer deterministic mappings. Add focused tests with implementation. Never claim an unexecuted test passed or an unvalidated adapter works.
5. Keep credentials out of content scripts, page context, logs, and source control. Never bypass CAPTCHA/MFA/access controls, assign arbitrary file paths, or submit without per-application approval.
6. Submission approval must bind to the current application and review revision. Never interpret queue start or another application's approval as permission. Never mark a click as confirmed submission.
7. Keep runtime and infrastructure simple. Do not introduce backend services, discovery connectors, or unapproved dependencies.

## Reporting

Report files changed, milestone scope, implementation status, exact tests executed/results, limitations, risks, and acceptance criteria. Update `CURRENT_IMPLEMENTATION_STATUS.md` after every completed milestone.

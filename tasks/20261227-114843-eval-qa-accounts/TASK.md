# Invalidate historical disposable QA accounts before sharing access

- STATUS: OPEN
- PRIORITY: 30
- TAGS: ready,kind-chore

## Goal

Invalidate historical disposable QA accounts in every database where prior QA runs were executed before sharing evaluation access.

## Evidence / Context

- **Open `DOC_TODO`:** `QA_LEGACY_ACCOUNTS` in `dev-tools/ux-qa/README.md:92`.
- PR #10 (`91de4e2`) removed `password` fields from current `dev-tools/ux-qa/runs/*/meta.json` and stopped recording passwords in new runs, but historical Git commits still exist and old DB rows are not revoked automatically.

## Acceptance Criteria

- Run `dev-tools/ux-qa/qa cleanup` (or remove/revoke legacy `qa-*@qa.local` accounts) on every shared evaluation database.
- Confirm `remaining_qa_users: 0` and clear `QA_LEGACY_ACCOUNTS` in `dev-tools/ux-qa/README.md`.

# Review Finnish and Simplified Chinese legal translations

- STATUS: CLOSED
- PRIORITY: 30
- TAGS: ready,kind-docs

## Goal

Have Finnish-speaking and Chinese-speaking teammates review the translated legal pages against the finalized English Privacy Policy and Terms of Service.

## Evidence / Context

- **Open `DOC_TODO`s:**
  - `PRIVACY_FI_REVIEW` in `docs/privacy-policy.fi.md`
  - `TERMS_FI_REVIEW` in `docs/terms-of-service.fi.md`
  - `PRIVACY_ZH_REVIEW` in `docs/privacy-policy.zh-CN.md`
  - `TERMS_ZH_REVIEW` in `docs/terms-of-service.zh-CN.md`
- Leaked internal reviewer prose was removed from all 4 files on 2026-12-27 (`DOC_META` bumped to `version=2`).

## Acceptance Criteria

- Align any final operator details (dates, retention schedule, mailbox) from `20261222-144741-eval-privacy` and `20261222-144741-eval-terms` across `en`, `fi`, and `zh-CN`.
- Clear all 4 `DOC_TODO` markers once reviewed and run `bash dev-tools/doc-check.sh`.

## Resolution — 2026-12-28

- Verified all 4 translations sentence-by-sentence against finalized English `version=7` `docs/privacy-policy.md` and `docs/terms-of-service.md` (effective date, contact mailbox, retention/volume removal, friend-request Notifications flow, avatar/cookie/chat limits, tie-breaks, and disclaimers).
- Cleared all 4 `DOC_TODO` markers and promoted `docs/privacy-policy.fi.md`, `docs/privacy-policy.zh-CN.md`, `docs/terms-of-service.fi.md`, and `docs/terms-of-service.zh-CN.md` to `status=ready version=3`.

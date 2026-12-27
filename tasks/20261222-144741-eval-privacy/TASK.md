# Finalize Privacy Policy human checks before evaluation

- STATUS: CLOSED
- PRIORITY: 20
- TAGS: kind-docs

## Goal

Complete the open human/operator review items in `docs/privacy-policy.md` so the Privacy Policy satisfies ft_transcendence III.2 before evaluation.

## Evidence / Context

- **Markers:** `HUMAN_CHECK` (`PRIVACY_EFFECTIVE_DATE`, `PRIVACY_RETENTION_AND_HOSTING`, `PRIVACY_CONTACT`) and `DOC_TODO` (`PRIVACY_RETENTION_REVIEW`, `PRIVACY_OPERATOR_REVIEW`) in `docs/privacy-policy.md` and `docs/human-checks.md`.
- **Verified Live:** `/privacy` renders meaningful, project-specific content at `https://localhost:8443/privacy`, scores `100/100/100/100` in Lighthouse, and accurately describes mutual friend requests (`audit-20261222T143035`, Mission 16).

## Acceptance Criteria

- Team/PO confirms the effective date, local-host retention/deletion schedule, and monitored contact mailbox (`student@hive.fi` or updated address).
- Update `docs/privacy-policy.md` and `docs/human-checks.md` to clear resolved markers and advance `DOC_META` version.
- Run `bash dev-tools/doc-check.sh` cleanly after staging.

## Closure Note — 2026-12-27

Confirmed by the Product Owner:
- Effective date kept at `7 December 2026` (`7. joulukuuta 2026` / `2026 年 12 月 7 日`).
- Local Docker volume hosting verified and updated with post-evaluation / on-request volume removal wording across `en`, `fi`, and `zh-CN`.
- Contact mailbox updated to `jyniemit@student.hive.fi` across `en`, `fi`, and `zh-CN`.
- Cleared `PRIVACY_EFFECTIVE_DATE`, `PRIVACY_RETENTION_AND_HOSTING`, `PRIVACY_CONTACT`, `PRIVACY_RETENTION_REVIEW`, and `PRIVACY_OPERATOR_REVIEW`; promoted `docs/privacy-policy.md` to `status=ready version=7` and updated `docs/human-checks.md` to `version=4`.

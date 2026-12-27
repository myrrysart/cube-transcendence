# Finalize Terms of Service human checks before evaluation

- STATUS: CLOSED
- PRIORITY: 20
- TAGS: kind-docs

## Goal

Complete the open human/operator review items in `docs/terms-of-service.md` so the Terms of Service satisfy ft_transcendence III.2 before evaluation.

## Evidence / Context

- **Markers:** `HUMAN_CHECK` (`TERMS_EFFECTIVE_DATE`, `TERMS_CONTACT`) and `DOC_TODO` (`TERMS_OPERATOR_REVIEW`) in `docs/terms-of-service.md` and `docs/human-checks.md`.
- **Verified Live:** `/terms` renders meaningful, project-specific content at `https://localhost:8443/terms`, scores `100/100/100/100` in Lighthouse, and matches actual mutual friend-request behavior (`audit-20261222T143035`, Mission 16).

## Acceptance Criteria

- Team/PO confirms the effective date and monitored contact mailbox.
- Update `docs/terms-of-service.md` and `docs/human-checks.md` to clear resolved markers and advance `DOC_META` version.
- Run `bash dev-tools/doc-check.sh` cleanly after staging.

## Closure Note — 2026-12-27

Confirmed by the Product Owner:
- Effective date kept at `7 December 2026` (`7. joulukuuta 2026` / `2026 年 12 月 7 日`).
- Contact mailbox updated to `jyniemit@student.hive.fi` across `en`, `fi`, and `zh-CN`.
- Cleared `TERMS_EFFECTIVE_DATE`, `TERMS_CONTACT`, and `TERMS_OPERATOR_REVIEW`; promoted `docs/terms-of-service.md` to `status=ready version=7` and updated `docs/human-checks.md` to `version=4`.

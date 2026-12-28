# Resolve open srcs/md contract DOC_TODOs before final evaluation

- STATUS: OPEN
- PRIORITY: 40
- TAGS: ready,kind-docs,architecture

## Goal

Review and resolve the remaining open `DOC_TODO` markers in `srcs/md/` and `setup/README.md` that belong to finalized evaluation acceptance criteria.

## Evidence / Context

- `bash dev-tools/doc-check.sh --todos` reported 37 open decisions and 8 human checks on 2026-12-27.
- Key contract markers: `PROFILE_ACCEPTANCE` (`srcs/md/player-profiles.md`), `CHAT_ACCEPTANCE` (`srcs/md/room-chat.md`), `OVERVIEW_SCOPE_REVIEW` / `OVERVIEW_CHALLENGE_GENERATION` / `OVERVIEW_LOCAL_TLS` / `OVERVIEW_RELEASE_VERIFICATION` (`srcs/md/project_overview.md`), `CONTRIBUTION_BROWSER_ACCEPTANCE` / `CONTRIBUTION_PUBLIC_RELEASE` (`srcs/md/backend-contribution.md`), and `OPS_LOCAL_TLS` / `OPS_WORKER_HEALTH` (`setup/README.md`).

## Acceptance Criteria

- Close or update each `DOC_TODO` once the corresponding acceptance check (LAN, browser, team scope review) completes.
- Promote reviewed contracts to `status=ready` only when they have zero open `DOC_TODO`s.

## Progress — 2026-12-28

- **Closed 11 `DOC_TODO`s:**
  - `AGENTS_GUIDE_REVIEW` (`srcs/md/agents-how-to.md`)
  - `HARNESS_WORKFLOW_REVIEW` (`srcs/md/contract-harness.md`)
  - `TATR_CLI_VERSION`, `TATR_STATUS_COMMAND` (`srcs/md/tatr-how-to.md`)
  - `PROFILE_ACCEPTANCE` (`srcs/md/player-profiles.md`)
  - `CHAT_ACCEPTANCE` (`srcs/md/room-chat.md`)
  - `OVERVIEW_SCOPE_REVIEW`, `OVERVIEW_CHALLENGE_GENERATION` (`srcs/md/project_overview.md`)
  - `CONTRIBUTION_PUBLIC_RELEASE` (`srcs/md/backend-contribution.md`)
  - `OPS_WORKER_HEALTH` (`setup/README.md`)
  - `PLANS_PROMOTION_REVIEW` (`docs/considered-plans.md`, archived)
- **Promoted 6 documents to `status=ready`:** `srcs/md/agents-how-to.md` (v3), `srcs/md/contract-harness.md` (v4), `srcs/md/tatr-how-to.md` (v2), `srcs/md/player-profiles.md` (v5), `srcs/md/room-chat.md` (v2), and `docs/considered-plans.md` (v2).
- **Legal reviews closed (`20261227-114843-eval-legal-review`):** All 4 Finnish and Simplified Chinese legal translations promoted to `status=ready` (v3); `OVERVIEW_RELEASE_VERIFICATION` narrowed to physical LAN/TLS only.
- **Remaining 4 open markers in task scope:** `OVERVIEW_LOCAL_TLS`, `OVERVIEW_RELEASE_VERIFICATION` (`srcs/md/project_overview.md` v10), `CONTRIBUTION_BROWSER_ACCEPTANCE` (`srcs/md/backend-contribution.md` v8), and `OPS_LOCAL_TLS` (`setup/README.md` v8) — all blocked solely on `20261222-144741-eval-lan`.

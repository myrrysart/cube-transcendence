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

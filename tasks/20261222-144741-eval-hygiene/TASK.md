# Clean repo hygiene and pass dev-tools/doc-check.sh

- STATUS: CLOSED
- PRIORITY: 40
- TAGS: ready,kind-chore

## Goal

Clean untracked/draft repository clutter and bring `bash dev-tools/doc-check.sh --staged` to a clean pass before final submission.

## Evidence / Context

- Empty `status=draft` stub files (`docs/ARCHITECTURE.md`, `MODULES.md`, `REQUIREMENTS.md`, `TEAM.md`) were removed in PR #10 (`91de4e2`).
- Untracked `.test.swp` still triggers `ERROR [UNMAPPED_FILE] .test.swp` in working-tree `dev-tools/doc-check.sh`.
- The 4 edited legal translation docs (`docs/privacy-policy.{fi,zh-CN}.md`, `docs/terms-of-service.{fi,zh-CN}.md`) need staging + `bash dev-tools/doc-check.sh --record`.
- `git shortlog -sn --all` shows duplicate author spellings (`Antor Habib Chowdhury` / `Antor Habib`) and stray `git stash` commits (document or verify team attribution).

## Acceptance Criteria

- Remove `.test.swp` (if no longer needed by its owner).
- Review and stage intended changes, run `bash dev-tools/doc-check.sh --record`, review & stage `srcs/md/file-versions.tsv`, and verify `bash dev-tools/doc-check.sh --staged` exits `0`.

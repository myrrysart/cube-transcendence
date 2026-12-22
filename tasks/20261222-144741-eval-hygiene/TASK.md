# Clean repo hygiene and pass dev-tools/doc-check.sh

- STATUS: OPEN
- PRIORITY: 40
- TAGS: ready,kind-chore

## Goal

Clean untracked/draft repository clutter and bring `bash dev-tools/doc-check.sh --staged` to a clean pass before final submission.

## Evidence / Context

- Untracked `.test.swp` triggers `ERROR [UNMAPPED_FILE] .test.swp` in `dev-tools/doc-check.sh`.
- Empty `status=draft` stub files exist at `docs/ARCHITECTURE.md`, `docs/MODULES.md`, `docs/REQUIREMENTS.md`, and `docs/TEAM.md`.
- Pending `dev-tools/ux-qa/` additions (`16`–`19`, `subject-v19-checklist.md`, `bots.ts`, `cli.ts`, `README.md`, `01`–`06`) have temporary `0 / -` rows in `srcs/md/file-versions.tsv` awaiting staging and `--record`.
- `git shortlog -sn --all` shows duplicate author spellings (`Antor Habib Chowdhury` / `Antor Habib`) and stray `git stash` commits (document or verify team attribution).

## Acceptance Criteria

- Remove `.test.swp` (if no longer needed by its owner).
- Decide whether to populate or remove the 4 empty `docs/*.md` draft stubs.
- Review and stage intended changes, run `bash dev-tools/doc-check.sh --record`, review & stage `srcs/md/file-versions.tsv`, and verify `bash dev-tools/doc-check.sh --staged` exits `0`.

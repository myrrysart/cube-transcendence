# Run final backend unit and integration tests against Docker stack

- STATUS: OPEN
- PRIORITY: 30
- TAGS: ready,kind-test

## Goal

Run the full backend unit and integration test suite inside the Docker stack after the final pre-evaluation code fixes land, and confirm zero leftover QA test records in PostgreSQL.

## Evidence / Context

- Command documented in `README.md`:
  `docker compose --env-file .env -f setup/compose.yaml run --rm --no-deps -e NODE_ENV=test api sh -c 'node --test dist/backend/test/*.test.js dist/backend/test/*.integration.js'`
- Covers `auth.test.ts`, `drawing.test.ts`, `round.integration.ts`, `multiplayer.integration.ts`, `profile.integration.ts`, and `chat.integration.ts` in isolated temporary schemas.
- QA cleanup command: `dev-tools/ux-qa/qa cleanup` (confirmed `remaining_qa_users: 0` on 2026-12-22).

## Acceptance Criteria

- All backend unit and integration tests pass against the latest committed code.
- Frontend production build (`npm run build` / Docker `./start.sh`) succeeds cleanly.
- `dev-tools/ux-qa/qa cleanup` reports `remaining_qa_users: 0`.

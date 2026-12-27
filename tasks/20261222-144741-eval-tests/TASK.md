# Run final backend unit and integration tests against Docker stack

- STATUS: CLOSED
- PRIORITY: 30
- TAGS: kind-test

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

## Closure Note

Verified on 2026-12-27 after `./start.sh` rebuild:
- **Frontend tests:** `5/5` passed in `cube-frontend-build:local npm test` (`srcs/frontend/test/evaluation.test.mjs`).
- **Backend tests:** `36/36` passed with `--test-concurrency=1` inside Docker (`node --test --test-concurrency=1 dist/backend/test/*.test.js dist/backend/test/*.integration.js`). Note: running without `--test-concurrency=1` causes `prisma migrate deploy` contention across concurrent test files.
- **QA DB cleanup:** `dev-tools/ux-qa/qa cleanup` confirmed `remaining_qa_users: 0`.

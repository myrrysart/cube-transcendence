# Backend and infrastructure contribution

<!-- DOC_META: status=review version=8 -->
<!-- DOC_SYNC: Review after changes to backend, database, room protocol or local startup. -->

I added the backend and database flow around the existing drawing engine.
The engine still calculates geometry, feedback, scores and rankings. The backend
controls who can play, when a round runs, which drawing is accepted, and what is
saved.

## What I added

- Email/password signup, login and logout. Passwords are salted and hashed;
  sessions use HttpOnly cookies and hashed tokens in the database.
- PostgreSQL/Prisma tables and migrations for accounts, rooms, rounds, drawings,
  scoring jobs and results.
- Rooms for 1–4 players, ready state, host-controlled starts, host-configurable
  round timer (`15s` / `30s` / `60s` / infinite) and close rule (all submitted
  or first submission), and one shared server-authoritative clock.
- Drawing validation and a first-submission rule: an accepted drawing cannot be
  replaced, and other drawings stay private until results.
- A separate worker that calls the existing engine after a round closes and saves
  one official result. Expired worker claims can recover after interruption.
- Authenticated WebSocket room/result updates and reconnect recovery.
- Multiplayer UI and player profiles/friends. The old Backend practice testing
  screen is removed; regression tests retain the underlying development APIs.
- Editable display name/bio, safe uploaded/default avatars, authenticated player
  pages, mutual friend requests, notifications, room invitations and a friends list
  with session-heartbeat online status.
- Local Docker configuration, API health checks and automated tests.

The flow is: **draw → submit → validate and save → score after closure → save and
show the official result**. PostgreSQL retains the result across restarts.
Unsubmitted browser strokes are not saved.

## Run locally

Use Git and Docker Compose on the host; Node.js 24 and Bun run inside the build images. Copy .env.example to an untracked .env and
replace the example database password. Use a URL-safe password in the Compose
connection-string example. This setup is local development, not public deployment.

From the repository root:

```console
docker compose --env-file .env -f setup/compose.yaml up -d --build --wait
```

Trust the exported local CA as described in the root README, then open https://localhost:8443 and sign in. The root README explains
how to bind one host to the school LAN and configure allowed browser origins. Use separate browser profiles
or normal/private contexts for independent accounts. Create a room, share its ID,
mark players ready, then let the host choose an approved challenge style and
projection (or use Any for either filter), round timer, and close rule before
starting. The catalog contains 735 approved challenges; rounds default to a
15-second drawing interval that closes early once every participant submits.

## Verification and remaining work

Backend tests run with npm test and npm run test:integration from srcs/backend.
Integration tests migrate/seed isolated temporary schemas and clean up only those
schemas. Frontend/backend builds, account/drawing checks, four-player HTTP/WS
integration tests, existing engine tests/typecheck and a live timed two-account
round passed. The Node.js 24 image and compiled integration tests also passed.

<!-- DOC_TODO: CONTRIBUTION_BROWSER_ACCEPTANCE — verify separate-machine LAN reconnect on physical evaluation devices before accepting remote-player release readiness. -->

Chrome drawing, touch, layout, keyboard controls, and multi-browser reconnect
passed automated UX-QA verification (Missions `06`, `13`–`19`, and
`audit-20261227T122830`); physical separate-machine LAN reconnect remains open
above. Public internet release (account recovery/verification, automated
retention, worker monitoring/stuck-job alerting, shared multi-instance rate
limits, and public HTTPS/WSS hosting) is explicitly deferred and out of scope
for the local / school-LAN 42 deliverable, matching
[the root README](../../README.md) Known Limitations. The complete local stack
now runs in containers with a Caddy HTTPS/WSS frontend, persisted local CA and
Secure session cookies. Legal footer pages describe actual local data handling. Physical
separate-machine LAN/TLS device trust remains an evaluation acceptance task.
Presence currently targets one API instance.
The creator and solo tools are internal and excluded from player navigation.
No evaluation module points are claimed by this contribution summary.

## Player-management increment

Profiles add optional bio/avatar fields, accepted mutual Friend rows and session
heartbeat timestamps through an additive migration. Sharp decodes bounded raster
images and persists only re-encoded WebP bytes in PostgreSQL. Profile views exclude
email and authentication data; only the current account can edit its fields.
See [the profile contract](player-profiles.md) for the module candidate and manual
acceptance checklist. This increment targets two points, not a validated award.

## Basic room chat increment

Added persisted, room-authorized chat during play, delivered through existing
WSS snapshots with a latest-50 reconnect window. Sender identity is server-owned;
500-character validation and transactional per-player/per-room rate limiting
protect the boundary. Profile links and the existing friends list complete the
user-interaction module candidate, subject to evaluator acceptance. There is no
advanced-chat claim. See [the chat contract](room-chat.md).

## Evaluation fixes — December 24, 2026

The results UI now displays the engine's official rank, preserving elapsed-time
tie-breaks and genuine ties. It shows scores to at most two decimal places without
using rounded scores to calculate a winner. Anonymous startup uses a public
non-cacheable session-status response instead of probing a protected profile.
Protected profile access still requires a registered session. Profiles expose a
selectable/copyable player ID and ID lookup. English, Finnish, and Simplified
Chinese legal pages and operator details are verified; physical
separate-machine LAN/TLS device trust remains open.

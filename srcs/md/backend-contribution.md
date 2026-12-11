# Backend and infrastructure contribution

<!-- DOC_META: status=review version=6 -->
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
- Rooms for 1–4 players, ready state, host-controlled starts and one shared timer.
- Drawing validation and a first-submission rule: an accepted drawing cannot be
  replaced, and other drawings stay private until results.
- A separate worker that calls the existing engine after a round closes and saves
  one official result. Expired worker claims can recover after interruption.
- Authenticated WebSocket room/result updates and reconnect recovery.
- Multiplayer UI and player profiles/friends. The old Backend practice testing
  screen is removed; regression tests retain the underlying development APIs.
- Editable display name/bio, safe uploaded/default avatars, authenticated player
  pages and a personal friends list with session-heartbeat online status.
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

Trust the exported local CA as described in the root README, then open https://localhost:8443 and select Multiplayer. The root README explains
how to bind one host to the school LAN and configure allowed browser origins. Use separate browser profiles
or normal/private contexts for independent accounts. Create a room, share its ID,
mark players ready, then let the host start. Multiplayer rounds draw from the
seeded approved challenge catalog (`srcs/backend/prisma/approved-challenges.json`,
735 compiled Challenge v2 records across 10 styles × 2 projections) using a
15-second drawing interval. The host configures the room's challenge style and
projection filter (`POST /api/rooms/:id/settings`, defaulting to opaque single
cube in perspective), which broadcasts to all room members and resets ready
states; rounds sample uniformly without repeating challenges already played in
the same room until the matching pool is exhausted.

## Verification and remaining work

Backend tests run with npm test and npm run test:integration from srcs/backend.
Integration tests migrate/seed isolated temporary schemas and clean up only those
schemas. Frontend/backend builds, account/drawing checks, four-player HTTP/WS
integration tests, existing engine tests/typecheck and a live timed two-account
round passed. The Node.js 24 image and compiled integration tests also passed.

<!-- DOC_TODO: CONTRIBUTION_BROWSER_ACCEPTANCE — verify Chrome drawing, touch, layout, keyboard controls and separate-machine reconnect before accepting the feature for release. -->
<!-- DOC_TODO: CONTRIBUTION_PUBLIC_RELEASE — complete account recovery/verification, retention, worker monitoring/retry policy, shared rate limits and HTTPS/WSS deployment review before public release. -->

Public deployment is deferred. The complete local stack now runs in containers
with a Caddy HTTPS/WSS frontend, persisted local CA and Secure session cookies.
Legal footer pages describe actual local data handling. Device trust and policy
review remain evaluation acceptance tasks. Presence
currently targets one API instance.
The browser-only solo and creator dev tools have been removed from the containerized frontend.
No evaluation module points are claimed by this contribution summary.

## Player-management increment

Profiles add optional bio/avatar fields, a directed Friend relation and session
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

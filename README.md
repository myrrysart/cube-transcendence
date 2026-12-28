*This project has been created as part of the 42 curriculum by abhaifou, achowdhu, jronnbla, jyniemit.*

# Cube Challenge Multiplayer

<!-- DOC_META: status=ready version=9 -->
<!-- DOC_SYNC: Review after changes to scope, architecture, gameplay, stack, startup, protocols or deployment. -->

## Description

**Cube Challenge Multiplayer** (**CubeArena**) is a real-time multiplayer
perspective-drawing web game built for the 42 `ft_transcendence` project.
Players see one reference face of a 3D cube, draw the missing edges from memory
and spatial reasoning, and receive automated accuracy feedback, scores, and
competition rankings.

### Key Features

- **Perspective-drawing gameplay:** Shared TypeScript geometry, stroke evaluation, scoring, tie-breaking, and ranking engine backed by 735 approved challenges.
- **1–4 player synchronized rooms:** Server-authoritative timer, readiness checks, host-only starts, and automatic early closure rules (`all_submitted` or `first_submission`).
- **Game customization:** Host-selectable challenge style and projection filters (or `Any`), configurable round duration (`15s` / `30s` / `60s` / unlimited), and close rules with sensible defaults.
- **Private submissions & durable scoring:** Accepted drawings stay private until round closure; a separate PostgreSQL-leased worker scores closed rounds and persists official results.
- **Player profiles & social graph:** Email/password accounts, editable display names and bios, validated 256×256 WebP avatar uploads with a default SVG fallback, copyable Player IDs, UUID lookup, mutual friend requests, notifications, room invitations, and heartbeat-based online status.
- **Persisted room chat:** Real-time plain-text room chat available in lobby, active rounds, and results, with server-side rate limiting, sender profile links, and a latest-50 reconnect window.
- **Themes & internationalization:** Three selectable visual themes (`GTA`, `Default`, `Dark`) and three complete languages (English, Finnish, Simplified Chinese) covering both the UI and legal pages.
- **Single-command HTTPS/WSS deployment:** Docker Compose stack fronted by Caddy 2 with automatic local CA TLS termination, persistent PostgreSQL storage, and automatic migrations/seeding.
- **Legal pages:** Accessible Privacy Policy (`/privacy`) and Terms of Service (`/terms`) linked in the footer on every screen in all three languages.

## Instructions

### Prerequisites

- **Git**
- **Docker** with a running daemon and the **Docker Compose** plugin

Node.js, Bun, and PostgreSQL run inside containers; host installations are not
needed. Verify Docker with `docker info` and `docker compose version`.

### Start the Application

1. Clone the repository and enter its directory:

   ```console
   git clone https://github.com/myrrysart/cube-transcendence.git
   cd cube-transcendence
   ```

2. Create your local environment file:

   ```console
   cp .env.example .env
   ```

   Edit `.env` and replace `POSTGRES_PASSWORD` with a long random URL-safe
   password (for example, a hexadecimal string). Do not commit `.env`. You do
   not need to create the database or configure a separate database URL for this
   setup.

3. Build and start all services with a single command:

   ```console
   ./start.sh
   ```

   This wraps `docker compose --env-file .env -f setup/compose.yaml up --build --wait -d`.
   Stop the stack anytime with `./stop.sh`; ordinary shutdown preserves saved
   data in Docker volumes.

4. Export and trust the local CA certificate using the HTTPS section below.

5. Open **https://localhost:8443** in Google Chrome, create an account or sign
   in, create/join a room, mark players ready, and start a round.

The first build requires internet access to download container images and
dependencies. The running game operates on the local network. Database
migrations and the seeded catalog of 735 approved challenges run automatically
on startup. Do not start a separate Vite dev server when using the container
stack.

### Player Profiles and Friends

Sign in, open the account menu (your avatar), and choose **My Profile**. You can
edit your display name and optional bio, upload a PNG/JPEG/WebP avatar (up to
256 KiB and four million pixels), or restore the default avatar. Each player has
a selectable, copyable Player ID (distinct from a Room ID).

Click a room member's name or use **Find player by ID** in your profile to open
another player's page and send a friend request. The recipient accepts or
declines it in **Notifications**. Acceptance creates a mutual friendship; either
player can remove it at any time. Friends can be invited into your room via
Notifications (invites still enforce membership and four-player capacity rules).
Online status refreshes every 15 seconds and expires after 45 seconds without an
authenticated Multiplayer/profile heartbeat. Logging out revokes that session
immediately; another active session can keep the player online.

Viewing profiles keeps your room connected and preserves the drawing board.
Active round timers continue running while you browse profiles.

### Chat While Playing

Join a multiplayer room to use **Room chat** beside the drawing board (below it
on smaller viewports). Type a message and press `Enter` or click **Send message** (`Shift+Enter`
inserts a new line). Chat works in the lobby, during rounds, and after results. All
current room members see room messages, including new joiners. Click a sender's
name to open their profile or send a friend request.

Messages are persisted in PostgreSQL. Reconnecting restores the latest 50
messages. Messages are plain text (1–500 characters), rate-limited to one per
player per room per second. Failed sends keep your draft in the input without
automatic retries. Leaving a room or signing out ends chat access. Sending a
message never submits or resets your drawing.

### Trust HTTPS on Each Player's Computer

HTTPS encrypts browser traffic and authenticates the server certificate. Caddy
generates a local certificate authority (CA) and issues/renews the TLS
certificate automatically with no public domain required.

After startup, export only the public root certificate:

```console
docker compose --env-file .env -f setup/compose.yaml cp frontend:/data/caddy/pki/authorities/local/root.crt setup/local-ca.crt
```

Share `setup/local-ca.crt` with each player through a trusted channel and
confirm its SHA-256 fingerprint before trusting it:

```console
openssl x509 -in setup/local-ca.crt -noout -fingerprint -sha256
```

- **macOS:** import into Keychain Access, open Trust settings, and trust for SSL (use the login keychain if system changes are restricted).
- **Windows:** import into the current user's Trusted Root Certification Authorities store.
- **Linux/Chrome:** import as a trusted local certificate authority in the browser/OS certificate manager (managed school machines may require IT assistance).

Restart the browser if needed and open the configured HTTPS address. Never share
Caddy's CA private key or the `caddy-data` volume. The exported `setup/local-ca.crt`
is Git-ignored. Normal shutdowns preserve the CA volume; deleting that volume
regenerates the CA.

Verify the certificate from the command line without modifying OS trust:

```console
curl --cacert setup/local-ca.crt https://localhost:8443/api/ready
```

### Play Across the Local / School Network

**One computer runs the containers; all players connect to that host's address.**
Running separate stacks creates separate databases and rooms.

Find the host's LAN IPv4 address (for example with `hostname -I`) and set
`SITE_HOST` in `.env`:

```dotenv
SITE_HOST=<HOST-LAN-IP>
```

`SITE_HOST` is the hostname or IP without scheme or port. When you run
`./start.sh`, it automatically takes the first IP from `SITE_HOST`, binds
`WEB_BIND_ADDRESS=0.0.0.0`, sets `APP_ORIGIN=https://<HOST-LAN-IP>:8443`,
and prints the LAN URL. (If running `docker compose` directly without
`./start.sh`, set `WEB_BIND_ADDRESS=0.0.0.0` and
`APP_ORIGIN=https://<HOST-LAN-IP>:8443` explicitly in `.env`.)

Export and trust `setup/local-ca.crt` on every player's computer, and have all
players (including the host) open `https://<HOST-LAN-IP>:8443` in Chrome. TCP
port `8443` must be allowed on the host firewall and local network. Client
isolation on some Wi-Fi networks can prevent peer connections between PCs.
`APP_ORIGIN` must match the browser origin exactly (scheme, host, and port).
For testing multiple accounts on a single machine, use separate browser
profiles or normal/incognito windows.

### Services Inside Docker

| Service | Responsibility |
| --- | --- |
| `frontend` | Builds React with the committed Bun lockfile; Caddy 2 serves static files over HTTPS and proxies HTTPS/WSS requests to the API. |
| `api` | NestJS accounts, sessions, room/round authority, validation, WebSocket snapshots, and accepted submissions. |
| `worker` | Claims closed-round scoring jobs from PostgreSQL, invokes the shared engine, and saves the official result. |
| `db` | PostgreSQL 16 storage for accounts, profiles, friends, chat, rooms, rounds, drawings, jobs, and results. |
| `migrate` | Runs committed Prisma migrations and seeds the 735 approved challenges, then exits `0`. |

Only the frontend HTTPS port (`8443`) is published by default. The API and
PostgreSQL remain on Docker's internal network. Default binding is loopback; LAN
binding is enabled explicitly in `.env`. Production-mode sessions use `HttpOnly`,
`SameSite=Strict`, `Secure` cookies and disable development guest login. The
frontend automatically selects `wss://` when served over `https://`.

### Everyday Commands

```console
docker compose --env-file .env -f setup/compose.yaml ps
docker compose --env-file .env -f setup/compose.yaml logs --tail=80 api worker frontend
docker compose --env-file .env -f setup/compose.yaml down
```

`down` stops containers while preserving the PostgreSQL and Caddy volumes (do
not pass `-v` unless you intentionally want to wipe local data). After pulling
changes, run `./start.sh` again to rebuild images and apply new migrations. An
HTTP `403` on API calls usually means the browser origin does not match
`APP_ORIGIN`; a `502` or failed `/api/ready` indicates the API or database is
still starting or unhealthy.

### Contract and Documentation Harness

From the repository root, run the verification checks and optionally install the
pre-commit hook:

```console
bash dev-tools/doc-check.sh
bash dev-tools/install-hooks.sh
bash dev-tools/install-hooks.sh --check
```

After staging reviewed changes, record and verify the file-version registry:

```console
bash dev-tools/doc-check.sh --record
git diff -- srcs/md/file-versions.tsv
git add srcs/md/file-versions.tsv
bash dev-tools/doc-check.sh --staged
```

See [srcs/md/contract-harness.md](srcs/md/contract-harness.md) for mappings and
hook behavior. Run `bash dev-tools/test-harness.sh` to execute harness tests
in disposable repositories.

### Automated Tests

With the stack running, execute the compiled backend unit and integration suites
(serialized with `--test-concurrency=1` so temporary schema migrations do not
contend):

```console
docker compose --env-file .env -f setup/compose.yaml run --rm --no-deps -e NODE_ENV=test api sh -c 'node --test --test-concurrency=1 dist/backend/test/*.test.js dist/backend/test/*.integration.js'
```

`NODE_ENV=test` applies only to the disposable test container (allowing legacy
guest-flow tests) while the running API stays in production mode. Integration
tests create and remove unique temporary PostgreSQL schemas and leave saved
application data untouched.

Run the frontend build and regression test suite inside the Docker build stage
(covers official rankings, real ties, fractional score differences, legal-page
language switching, dark-theme contrast, and UUID lookup whitespace handling):

```console
docker build --target build -t cube-frontend-build:local -f setup/frontend.Dockerfile .
docker run --rm cube-frontend-build:local npm test
```

See [setup/README.md](setup/README.md) for host development and diagnostics notes.

## Team Information

| Member | 42 Login | Assigned Role(s) | Responsibilities |
| --- | --- | --- | --- |
| Jyry Niemitalo | `jyniemit` | Product Owner, Project Manager, Developer | Product vision, scope and priority decisions, task coordination (`tasks/`), perspective-drawing game engine, and UX-QA verification harness. |
| Abdel Haifouli | `abhaifou` | Technical Lead, Developer | System and backend architecture, code reviews, NestJS API, PostgreSQL/Prisma schema, durable scoring worker, WebSockets, profiles/friends/chat, HTTPS/Caddy containerization, and legal pages. |
| Antor Habib Chowdhury | `achowdhu` | Developer | React/TypeScript/Tailwind frontend architecture, multiplayer canvas and lobby/results UI, selectable themes, 3-language i18n, room customization UI, and startup scripts. |
| Jonathan "Joa" Rönnblad | `jronnbla` | Developer | Contract and documentation verification harness (`dev-tools/doc-check.sh`, AWK checkers, Git hooks, test suite) and contract governance workflow. |

## Project Management

- **Task Organization:** Work is broken into feature-scoped records tracked locally in `tasks/` using **Tatr** (see [srcs/md/tatr-how-to.md](srcs/md/tatr-how-to.md)), with workflow tags (`ready`, `work`, `review`) and `owner-<login>` assignment tags. Architectural contracts live alongside the project in `srcs/md/` so frontend, backend, and engine stay aligned.
- **Communication & Cadence:** The team coordinates daily via **Discord** and **in-person collaboration at Hive Helsinki**, holding **weekly and ad-hoc syncs** to plan milestones, unblock integration work, and verify acceptance criteria.
- **Code Review & Quality Gates:** Changes move through feature branches and **GitHub Pull Requests**, checked against the contract/documentation verification harness (`dev-tools/doc-check.sh`) and the automated browser UX-QA suite (`dev-tools/ux-qa/`).

## Technical Stack

| Layer | Technologies | Role |
| --- | --- | --- |
| Frontend | React 19, TypeScript, Tailwind CSS 3, Vite 7 | Interactive drawing canvas, multiplayer UI, themes, i18n, and static production build. |
| Backend | NestJS 11, Node.js 24, TypeScript, Sharp, `ws` | HTTP/WebSocket entry points, session auth, game authority, and raster avatar re-encoding. |
| Database | PostgreSQL 16, Prisma ORM 6.19 | Relational integrity, transactional updates, typed queries, and versioned migrations. |
| Game Engine | Shared TypeScript (`srcs/core/game-engine`) | Cube geometry, challenge compilation, stroke evaluation, scoring, and deterministic ranking. |
| Operations | Docker Compose, Caddy 2, Bun 1.4.4 | Single-command deployment, locked frontend builds, static serving, and HTTPS/WSS termination. |

### Justifications for Major Technical Choices

- **React 19 + Tailwind CSS + Vite:** Component composition fits stateful drawing, lobby, chat, and profile views; Tailwind provides consistent responsive utility styling across three selectable themes via CSS custom properties, and Vite produces fast, lean production bundles.
- **NestJS 11 + Shared TypeScript:** NestJS gives a modular architecture with clear HTTP/WebSocket validation boundaries. Sharing TypeScript contracts and `srcs/core/game-engine` between browser and server guarantees identical drawing validation, scoring rules, and tie-breaking logic without duplicate implementations.
- **PostgreSQL 16 + Prisma ORM:** Multi-user rooms, reciprocal friendships, atomic single-submission enforcement, and lease-based scoring jobs depend on ACID transactions and foreign-key constraints. Prisma keeps the schema, migrations, and TypeScript query layer strictly synchronized.
- **Separate PostgreSQL-leased Scoring Worker:** Running evaluation in a dedicated `worker` container using expiring `ScoringJob` leases keeps CPU-heavy scoring off the HTTP/WebSocket event loop and recovers safely from crashes without introducing an external message-queue dependency.
- **Docker Compose + Caddy 2:** One command (`./start.sh`) builds, migrates, seeds, and serves the entire stack with automatic local CA HTTPS/WSS termination and same-origin proxying so only port `8443` is exposed.

## Database Schema

```text
User ──< Session
User ──< Friend >── User
User ──< FriendRequest >── User
User ──< RoomInvitation >── Room
User ──< RoomParticipant >── Room ──< Round ──> Challenge
User ──< RoundParticipant >── Round
RoundParticipant ── Submission
Round ── ScoringJob
Round ── RoundResult
Room ──< RoomMessage >── User
```

| Model | Key fields and types | Purpose / constraints |
| --- | --- | --- |
| `User` | `id UUID`, `label text`, `email text?`, `passwordHash text?`, `bio text`, `avatar bytea?`, `avatarUpdatedAt timestamptz?` | Unique email for registered accounts; nullable credentials also support disposable test-mode guests. |
| `Session` | `tokenHash text` PK, `userId UUID`, `kind enum`, `expiresAt timestamptz`, `lastSeenAt timestamptz?` | Expiring account/guest sessions linked to a user; only token hashes are stored. |
| `RoomMessage` | `id UUID`, `roomId UUID`, `authorId UUID`, `text varchar(500)`, `createdAt timestamptz` | Persisted room chat with indexed latest-50 reads and per-sender throttling. |
| `Friend` | composite PK `(userId UUID, friendId UUID)` | Two reciprocal rows per accepted mutual friendship; foreign keys prevent self-friending. |
| `FriendRequest` | `id UUID`, `senderId UUID`, `recipientId UUID`, `createdAt timestamptz` | Pending request with unique sender/recipient pair; acceptance atomically creates reciprocal `Friend` rows. |
| `RoomInvitation` | `id UUID`, `roomId UUID`, `senderId UUID`, `recipientId UUID`, `createdAt/acceptedAt/declinedAt timestamptz?` | Room invite notification and resolution state; unique room/recipient pair. |
| `Challenge` | `id text`, `geometry JSONB`, catalog metadata | Approved engine geometry reused by rounds and filtered by host style/projection settings. |
| `Room` | `id UUID`, `hostId UUID`, `activeRoundId UUID?`, style/projection filters, optional duration, close rule | Room ownership, active round reference, and customizable match settings. |
| `RoomParticipant` | composite PK `(roomId UUID, userId UUID)`, `ready boolean`, `lastSeenAt timestamptz?` | Room membership, readiness flag, and presence tracking. |
| `Round` | `id UUID`, `challengeId text`, `roomId UUID?`, `startsAt timestamptz`, `endsAt/closedAt timestamptz?`, `closeRule enum` | Server-authoritative challenge, deadline, and early-closure state. |
| `RoundParticipant` | `id UUID`, `roundId UUID`, `userId UUID` | Unique `(roundId, userId)` pair freezing who belongs to the round. |
| `Submission` | `participantId UUID` PK, `drawing JSONB`, `receivedAt timestamptz` | Guarantees at most one accepted drawing per participant per round. |
| `ScoringJob` | `roundId UUID` PK, `status enum`, `claimToken UUID?`, `leaseUntil timestamptz?`, `attempts integer` | Durable scoring work with expiring claims and crash-safe retries. |
| `RoundResult` | `roundId UUID` PK, `result JSONB`, `createdAt timestamptz` | Single persisted official result and ranking per round. |

See [srcs/backend/prisma/schema.prisma](srcs/backend/prisma/schema.prisma) and
[srcs/backend/prisma/migrations](srcs/backend/prisma/migrations) for the
authoritative schema. Passwords are stored exclusively as **salted `scrypt`
hashes**; session cookies contain random opaque tokens whose **hashes only** are
persisted in PostgreSQL.

## Features List

| Feature | Description | Team Member(s) |
| --- | --- | --- |
| Perspective-drawing game engine | Cube geometry, challenge compiler, stroke evaluation, accuracy feedback, deterministic scoring, and tie-breaking rankings; internal solo/creator tooling. | Jyry Niemitalo (`jyniemit`) |
| Accounts and sessions | Email/password signup and login with salted `scrypt` hashes, logout, expiring `HttpOnly` cookie sessions, and rate limiting. | Abdel Haifouli (`abhaifou`) |
| Player profiles, avatars & friends | Editable display name/bio, validated 256×256 WebP avatar upload with default SVG fallback, selectable/copyable Player ID, UUID lookup, mutual friend requests, notifications, room invites, aggregate stats, and heartbeat online status. | Abdel Haifouli (`abhaifou`), Antor Habib Chowdhury (`achowdhu`) |
| Rooms, timed rounds & customization | Up to 4 players, readiness, host-only starts, 735 approved challenges, style/projection filters, `15s`/`30s`/`60s`/unlimited timers, and all/first-submission close rules. | Abdel Haifouli (`abhaifou`), Antor Habib Chowdhury (`achowdhu`), Jyry Niemitalo (`jyniemit`) |
| Private submissions & durable scoring | Boundary validation, one accepted drawing per player, no live stroke sharing, PostgreSQL `ScoringJob` claims/leases, and a separate scoring worker. | Abdel Haifouli (`abhaifou`), Jyry Niemitalo (`jyniemit`) |
| Persisted room chat | Plain-text room messaging in lobby/round/results, membership checks, 1 msg/sec per-player rate limit, latest-50 reconnect window, and sender profile links. | Abdel Haifouli (`abhaifou`), Antor Habib Chowdhury (`achowdhu`) |
| Real-time WebSocket updates | Authenticated WSS snapshots for rooms, readiness, timers, chat, presence, reconnect recovery, and persisted ranked results. | Abdel Haifouli (`abhaifou`), Antor Habib Chowdhury (`achowdhu`) |
| Multiplayer UI & themes | Login-first flow, lobby controls, responsive drawing canvas, timer, official rank/score board, and three switchable themes (`GTA`, `Default`, `Dark`). | Antor Habib Chowdhury (`achowdhu`) |
| Multi-language support | English, Finnish, and Simplified Chinese translations across the UI and Privacy Policy / Terms of Service pages with an in-UI language switcher. | Antor Habib Chowdhury (`achowdhu`), Abdel Haifouli (`abhaifou`) |
| HTTPS/WSS containers & legal pages | Docker Compose stack with Caddy 2 TLS proxy, persistent PostgreSQL/Caddy volumes, automatic migrations/seeding, `./start.sh`, and `/privacy` + `/terms` footer pages. | Abdel Haifouli (`abhaifou`), Antor Habib Chowdhury (`achowdhu`) |
| Contract & UX-QA harnesses | Staged file/contract revision enforcement (`dev-tools/doc-check.sh`) with Git pre-commit hooks, plus automated Playwright/axe/Lighthouse UX-QA suite (`dev-tools/ux-qa/`). | Jonathan Rönnblad (`jronnbla`), Jyry Niemitalo (`jyniemit`) |

## Modules

### Point Calculation

**Total Claimed: 17 points** — **14 mandatory points + 3 bonus points**
(**7 Major × 2 pts + 3 Minor × 1 pt = 17 points**).

Mandatory email/password authentication, Docker containerization, and Privacy
Policy / Terms of Service pages are baseline requirements and are **not** counted
toward module points. All module dependencies are satisfied (the complete game
module precedes multiplayer, remote players, and game customization; the
standard user profile/friends flow precedes user interaction).

| Module | Type / Pts | Justification | Implementation | Contributor(s) |
| --- | :---: | --- | --- | --- |
| **Web:** Frameworks for frontend and backend | Major (2) | Uses structured ecosystems on both tiers (replaces the two minor framework modules). | React 19 + Vite 7 + Tailwind CSS 3 frontend; NestJS 11 backend with modular HTTP/WebSocket boundaries. | `achowdhu`, `abhaifou` |
| **Web:** ORM for the database | Minor (1) | Ensures type-safe database access, relational integrity, and reproducible schema evolution. | Prisma 6.19 schema (`srcs/backend/prisma/schema.prisma`), committed SQL migrations, and PostgreSQL 16 queries. | `abhaifou` |
| **Web:** Real-time features (WebSockets) | Major (2) | Live multiplayer rounds, readiness, chat, and presence require low-latency bidirectional sync and graceful reconnects. | Authenticated WSS endpoint (`ws`), server-pushed snapshots, heartbeat presence, and reconnect state/chat recovery. | `abhaifou`, `achowdhu` |
| **Gaming:** Complete web-based game | Major (2) | Core product: a competitive, playable 2D perspective-drawing game with objective rules and clear win/tie/loss outcomes. | Shared `srcs/core/game-engine` geometry/scoring/ranking engine, interactive canvas, round timer, and official standings board displaying up to two decimal places and true competition ranks. | `jyniemit`, `achowdhu`, `abhaifou` |
| **Gaming:** Multiplayer (3+ players) | Major (2) | Extends head-to-head play to 1–4 simultaneous participants with fair shared deadlines and private drawing secrecy. | `RoomParticipant`/`RoundParticipant` tables, synchronized server clock, privacy until closure, and four-player HTTP/WSS integration tests. | `abhaifou`, `achowdhu`, `jyniemit` |
| **Gaming:** Remote players | Major (2) | Enables players on separate computers to compete live over the local/school network with resilient disconnection handling. | Shared-server LAN HTTPS/WSS Compose configuration (`SITE_HOST`/`APP_ORIGIN`), server-authoritative timing, session reconnect recovery, and persisted results across restarts. | `abhaifou`, `achowdhu` |
| **User Management:** Standard user management | Major (2) | Builds full player identity and social graph beyond mandatory login/signup. | Editable display name/bio, Sharp-validated/re-encoded 256×256 WebP avatar upload with default SVG fallback, selectable Player ID + UUID lookup, mutual friends, and 45s heartbeat online status. | `abhaifou`, `achowdhu` |
| **Web:** User interaction | Major (2) | Connects players socially inside and outside active matches. | Persisted room chat (plain text, 1 msg/sec limit, latest-50 reconnect), clickable player profiles, mutual friend requests/removal, and room invitations in Notifications. | `abhaifou`, `achowdhu` |
| **Gaming:** Game customization options | Minor (1) | Gives hosts replayability and pacing control over every match with sensible defaults. | Style/projection filters over 735 approved challenges, `15s`/`30s`/`60s`/unlimited timers, `all_submitted`/`first_submission` close rules, and automatic readiness reset on setting changes. | `achowdhu`, `abhaifou`, `jyniemit` |
| **A11y & i18n:** Multiple languages (3+) | Minor (1) | Makes the game and its legal notices accessible to international players with instant switching. | Complete English (`en`), Finnish (`fi`), and Simplified Chinese (`zh-CN`) translations for the UI, Privacy Policy, and Terms of Service via `LanguageContext` and a persistent switcher. | `achowdhu`, `abhaifou` |

## Individual Contributions

### Jyry Niemitalo (`jyniemit`) — Product Owner, Project Manager, Developer

- **Engine & Core Game Logic:** Designed and implemented the shared TypeScript perspective-drawing game engine (`srcs/core/game-engine`), cube challenge compiler, stroke-hit evaluation, scoring formula, elapsed-time tie-breaking, and ranking logic, along with the engine API contract (`srcs/md/game-engine-api.md`) and initial local testing tooling.
- **Project Management & Architecture:** Established the repository layout, `AGENTS.md` directives, Tatr task workflow (`srcs/md/tatr-how-to.md`), initial documentation markers, and architectural baseline in `srcs/md/`.
- **Performance & UX-QA Harness:** Built the automated Playwright, axe-core, and Lighthouse UX-QA suite (`dev-tools/ux-qa/`) with 19 subject/accessibility/i18n/mobile missions, replaced slow native `<select>` controls with an in-DOM `SelectMenu`, removed heavy rendering bottlenecks, and resolved Dark-theme button contrast (`var(--primary-foreground)`) and UUID lookup whitespace validation.
- **Key Challenges & Solutions:** Balancing stroke hit-tolerance and fractional score tie-breaking so players receive intuitive feedback without misleading rounded rankings; solved by keeping exact floating-point scores internally, publishing authoritative engine ranks, and displaying two decimal places only when needed.

### Abdel Haifouli (`abhaifou`) — Technical Lead, Developer

- **Backend & Database Architecture:** Designed and built the NestJS 11 API, PostgreSQL 16 + Prisma 6.19 schema (14 relational models and migrations), authentication system (salted `scrypt` password hashes, hashed `HttpOnly`/`Secure` session tokens, rate limiting), and boundary validation.
- **Multiplayer Authority & Durable Scoring:** Implemented 1–4 player room/round lifecycle, server-authoritative clocks, private first-submission rules, authenticated WSS snapshots/presence/reconnect, and the separate PostgreSQL-leased `worker` container for crash-safe scoring (documented in [srcs/md/backend-contribution.md](srcs/md/backend-contribution.md)).
- **Profiles, Friends, Chat & Evaluation Fixes:** Added editable profiles, Sharp-decoded/re-encoded 256×256 WebP avatars, mutual friend requests, room invitations, persisted rate-limited room chat, public non-cacheable `GET /api/auth/session` discovery (eliminating cold-load `401` console noise), official rank rendering, Player ID copy/lookup, and frontend regression tests (`srcs/frontend/test/evaluation.test.mjs`).
- **Infrastructure & Legal Pages:** Containerized the stack with Docker Compose and Caddy 2 HTTPS/WSS local CA termination, authored English/Finnish/Simplified Chinese Privacy Policy and Terms of Service pages, and wrote backend unit/integration tests covering concurrent submissions, worker retries, and four-player flows.
- **Key Challenges & Solutions:** Preventing concurrent submission races, duplicate scoring, and stale-state flashes after reconnect; solved with primary-key submission uniqueness, expiring `ScoringJob` database leases, and single-source-of-truth WSS snapshots backed by persisted `RoundResult` rows.

### Antor Habib Chowdhury (`achowdhu`) — Developer

- **Frontend Architecture & UI:** Built the initial frontend skeleton and evolved it into the full React 19 + TypeScript + Tailwind CSS multiplayer application, including the login-first flow, theme-aware login cube artwork, lobby controls, interactive drawing canvas, round timer, and results board with translated edge-direction labels.
- **Backend Integration & Customization:** Integrated frontend auth sessions, WebSocket room/chat sync, the 735-challenge catalog filters, host timer/close-rule settings, solo challenge retry, and the one-command `./start.sh` / `./stop.sh` startup scripts.
- **Themes & Internationalization:** Implemented three switchable visual themes (`GTA`, `Default`, `Dark`) using CSS custom properties and the multi-language i18n system (`en`, `fi`, `zh-CN`) with an accessible language switcher and layout polish across desktop and mobile viewports.
- **Key Challenges & Solutions:** Keeping the drawing canvas, room chat, timer, and settings ergonomic across desktop and mobile viewports while handling CJK/Finnish text expansion and theme contrast; solved with flexible Tailwind layouts, CSS custom-property theme tokens, and iterative polish of result labels and chat placement.

### Jonathan "Joa" Rönnblad (`jronnbla`) — Developer

- **Contract & Documentation Verification Harness:** Engineered the staged file-revision and contract-drift enforcement system (`dev-tools/doc-check.sh`, `dev-tools/contract-check.awk`, `dev-tools/doc-lint.awk`, `dev-tools/install-hooks.sh`, `.githooks/pre-commit`, `.gitattributes`, and `srcs/md/file-versions.tsv`).
- **Governance & Harness Testing:** Authored [srcs/md/contract-harness.md](srcs/md/contract-harness.md), aligned `AGENTS.md` and `README.md` with the hook workflow, and built `dev-tools/test-harness.sh` to validate revision checks and error cases inside disposable Git repositories.
- **Key Challenges & Solutions:** Detecting unreviewed drift across contracts, source files, and documentation without relying on fragile ad-hoc checks or external tooling; solved with portable Bash/AWK scripts verifying staged content hashes and monotonic revisions against `srcs/md/file-versions.tsv`.

## Privacy Policy, Terms of Service & Known Limitations

- **Privacy Policy:** `/privacy` — source: [docs/privacy-policy.md](docs/privacy-policy.md) (plus `.fi.md` and `.zh-CN.md`).
- **Terms of Service:** `/terms` — source: [docs/terms-of-service.md](docs/terms-of-service.md) (plus `.fi.md` and `.zh-CN.md`).
- Footer links appear on every screen, follow the active language (`en`, `fi`, `zh-CN`), and open separately so an unfinished drawing is never lost.

### Known Limitations

- Designed for **local / school-LAN demonstration** using Caddy's local certificate authority (players trust `setup/local-ca.crt`). Public internet hosting, automated email verification/password reset, and remote backups are out of scope.
- Presence heartbeats and HTTP rate-limit counters run in memory for a single API instance.
- Room chat is intentionally basic (plain text, latest-50 reconnect window, no direct messages, message editing/deletion, or blocking UI).
- No self-service GDPR data-export or account-deletion endpoint is implemented; data requests are handled by the host operator as described in the Privacy Policy.

## Resources

- [React documentation](https://react.dev/learn)
- [NestJS documentation](https://docs.nestjs.com/)
- [Prisma documentation](https://www.prisma.io/docs)
- [PostgreSQL documentation](https://www.postgresql.org/docs/)
- [Tailwind CSS documentation](https://tailwindcss.com/docs)
- [Docker Compose documentation](https://docs.docker.com/compose/)
- [Caddy documentation](https://caddyserver.com/docs/)
- [Project overview](srcs/md/project_overview.md) and [game engine contract](srcs/md/game-engine-api.md)

The official 42 `ft_transcendence` subject (v19.0) and evaluation sheet define
project requirements. Gameplay was inspired by daromeon's Cube Challenge; no
external code or assets from it are reused.

### AI Assistance

AI coding and review tools were used as learning and productivity aids for
architecture discussion, drafting backend/frontend/infrastructure code and
documentation, writing automated tests, and building the local Playwright/axe/Lighthouse
UX-QA verification harness (`dev-tools/ux-qa/`). All committed code, contracts,
and documentation are reviewed and verified by the contributing team members,
backed by automated unit/integration tests and the contract harness
(`dev-tools/doc-check.sh`). Disposable AI discussions and planning notes are
kept out of source directories in `.scratch/`.

# Project Transcendence — Cube Challenge Multiplayer

<!-- DOC_META: status=review version=10 -->
<!-- DOC_SYNC: Review after changes to project scope, architecture, gameplay, stack, protocols, deployment, or directory ownership. -->

## 1. Project vision

Cube Challenge Multiplayer turns a short perspective-drawing drill into a
game. Given the closest visible face of a cube as a solid reference, a player
freehand-draws the other visible edges, submits the result, and receives
perspective feedback and a score that rewards both accurate strokes and
finishing every target path. The minimum presentation uses a three-point
perspective cube: the reference face is not a drawing requirement and never
receives feedback.

Challenge creation is a local authoring flow: it compiles a metric cube and a
center-tracking camera through orthographic, perspective, or equidistant
curvilinear-fisheye projection, assigns every projected edge a persisted role,
and saves an editable source draft beside the authoritative `Challenge` JSON
later stored by the backend. It is not a player-facing drawing mode. Publishing
user-created challenges is out of scope for the local evaluation deliverable:
gameplay uses only the 735 pre-compiled approved catalog challenges, while
`CreatorDraft` remains an internal authoring format bounded by
[the game engine contract](game-engine-api.md).

- **Multiplayer** is the sole end-user product interface and supports rooms of 1–4 simultaneous players. Every player
  receives the same prompt and server-controlled timer, but draws on a private
  canvas. The server calculates and publishes the ranked result.
- **Solo practice**, **Creator studio**, and the **Protocol inspector** are internal
  developer/authoring tools excluded from end-user navigation.
- The game has clear rules, a time limit, and a win/loss/tie result. It is not
  a general drawing application or a shared-canvas collaboration tool.

The core reference is the gameplay loop of daromeon’s Cube Challenge: infer a
cube from one face, draw the rest, and learn from immediate feedback. No code,
artwork, or assets are reused.

## 2. Tech stack and scope boundary

- **Frontend:** React (JSX), TypeScript, Tailwind CSS for the lobby, drawing
  surface, feedback, and results UI.
- **Backend:** NestJS on Node.js with TypeScript for validation, room and round
  state, WebSocket notifications, and authoritative scoring.
- **Database:** PostgreSQL with Prisma for relational user, room, round,
  submission, result, and claimable scoring-job data. PostgreSQL is also the
  initial durable queue for closed-round scoring; no separate queue service is
  introduced until measured queue delay or database contention requires one.
- **Game engine:** TypeScript implements all game rules, challenge generation,
  stroke evaluation, and scoring. Browser and server code compile to JavaScript.

The game uses browser pointer events for drawing and keyboard events for
shortcuts and accessible controls. React owns application screens and static UI;
the drawing surface and any animation loop remain outside React state updates.
Game rules and network message types must remain independent of the browser UI,
database, and NestJS framework so the server can validate every submission.

The product deliberately excludes infinite-canvas coordinates, paint tools,
colour mixing, screenshots, kitbashing, live shared strokes, private messaging, and general
asset management.

```mermaid
flowchart LR
    Player["Player browser"]

    subgraph Browser["React frontend (srcs/frontend)"]
        UI["React UI"]
        Canvas["Private drawing canvas"]
    end

    subgraph Core["Shared rules (srcs/core/game-engine)"]
        Engine["Deterministic compiler\nand evaluator"]
    end

    subgraph Edge["Deployment edge"]
        Caddy["Caddy\nlocal HTTPS / WSS"]
    end

    subgraph Server["NestJS backend (srcs/backend)"]
        Http["HTTP API"]
        Realtime["WebSocket gateway"]
        Rooms["Room and round authority"]
        Worker["Scoring job worker"]
    end

    Database[("PostgreSQL 16 + Prisma\n(state + scoring jobs)")]

    Player --> UI
    UI --> Canvas
    UI -. "solo practice only" .-> Engine
    UI -->|"HTTP: auth, rooms, final submission"| Caddy
    UI -->|"WebSocket: presence, ready, round, results"| Caddy
    Caddy --> Http
    Caddy --> Realtime
    Http --> Rooms
    Realtime --> Rooms
    Rooms --> Database
    Worker -->|"claim closed-round job"| Database
    Worker --> Engine
    Worker -->|"publish ranked result"| Realtime
```

### Protocol boundary

- **HTTP** handles authentication, room creation/joining, host-controlled
  room settings (`POST /rooms/:id/settings` for challenge style, projection,
  round timer, and close rule), and final drawing submission
  (`POST /rounds/:roundId/submission`).
- **WebSocket** communicates room presence, ready state, round start/end
  (`RoundPrompt`), disconnect/reconnect, and result publication. It never
  streams live drawing strokes.
- **Validation boundary:** TypeScript types do not validate runtime input; the
  server validates untrusted client payloads once at the HTTP/WebSocket entry
  point before persisting or evaluating them.

## 3. Game flow

1. A player signs in and creates or joins a multiplayer room (solo practice
   remains an internal developer tool excluded from end-user navigation).
2. The host can select an approved challenge style and projection (or Any for
   either filter), a round timer (`15s` / `30s` / `60s` / infinite), and a
   close rule (`last_submission` when all participants submit or time expires,
   or `first_submission` on the first accepted submission). Settings changes
   clear all players' ready states.
3. A multiplayer room starts only with 1–4 ready participants.
4. The server selects a matching challenge, preferring one not previously played
   in that room, then assigns every player a public round prompt with start
   timestamp, optional end timestamp, and close rule. It retains the full
   scoring challenge until result publication.
5. Each player freehand-draws the missing edges on their own canvas.
6. The server freezes each accepted final drawing, then evaluates every
   participant's drawing together when the round closes.
7. The result view shows every final drawing, score, rank, point feedback, and
   correct perspective guides.

The server is authoritative for capacity, room membership, timestamps,
submission acceptance, scoring, and final rankings. Clients never determine
the winner.

## 4. Directory structure and AI policy

- `srcs/md/`: reviewed architectural decisions and specifications.
- `srcs/frontend/`: React application.
- `srcs/backend/`: NestJS application, Prisma schema, and migrations.
- `srcs/core/game-engine/`: dependency-free TypeScript game rules shared by the
  frontend and backend applications. It receives and returns documented game
  data only; browser rendering, HTTP, database, and NestJS concerns stay at the
  edges.
- `.scratch/tmp/` and `.scratch/plan/`: disposable planning and generated
  material; decisions require human review before promotion.
- `tasks/`: Tatr creates, lists, and queries task records; teammates maintain
  their Markdown title, body, and metadata for standups, blockers, decisions,
  and workflow without moving or renaming Tatr HUID directories.
- `dev-tools/`: shared repository verification tools such as
  `dev-tools/doc-check.sh`. The [standalone harness](contract-harness.md) checks
  staged file revisions and contract references through `.githooks/pre-commit`.
  Git retains the file and contract history; AI tooling is optional.
- `setup/` and `build/`: Docker/Podman configuration.

## Implementation checkpoint — November 17, 2026

Creator and solo tools are internal and excluded from end-user navigation. The Backend practice testing
screen has been removed from product navigation; persisted practice APIs remain
for developer regression tests. The Prisma migrations and account/room flow are implemented. See
[the backend contribution](backend-contribution.md) and
[operations](../../setup/README.md) for setup and responsibilities.

A Multiplayer screen now supports email/password registration, login/logout,
rooms for 1–4 players, ready state, host-controlled start, synchronized prompts,
and authenticated WebSocket snapshots/results with reconnect recovery. Accounts
and room data are covered by a second additive migration. The multiplayer game uses the approved challenge catalog, seeded alongside
the development challenge. Hosts can filter rounds by challenge style and
projection; previously played matching challenges are avoided until the pool
has been exhausted. The base setup/compose.yaml now starts the built frontend,
Caddy, API, scoring worker and PostgreSQL with one command, applying migrations
and seed before the API starts. Only the frontend port is published; API/database
ports are internal unless the optional host-development override is used.

The default browser address is https://localhost:8443. A host can explicitly bind
the frontend to its LAN interface and allow the actual browser origin through
.env. Peers use that one host and database. Public internet hosting is deferred. Caddy now issues local certificates from a
persistent internal CA and terminates HTTPS/WSS. Every player device must trust
that CA. SITE_HOST selects the certificate address; APP_ORIGIN matches the HTTPS
browser address. API/database transport stays inside the Docker network. The
default API runs in production mode with Secure cookies and guests disabled.
The global footer exposes /privacy and /terms, rendered from the repository legal
Markdown documents in English, Finnish and Simplified Chinese, selected with the
UI language. The English, Finnish, and Simplified Chinese Privacy Policy and
Terms of Service (`docs/human-checks.md` clear), root `README.md` module plan,
and automated browser/accessibility audits (`audit-20261227T122830`) are
complete. Only physical separate-machine LAN/TLS verification remains open.
Anonymous startup uses
a public session-status endpoint; profile/game endpoints retain their access
checks. Result screens display server ranks without recalculating ties.
<!-- DOC_TODO: OVERVIEW_LOCAL_TLS — verify trusted HTTPS/WSS on every school evaluation device before claiming secure-connection compliance. -->
<!-- DOC_TODO: OVERVIEW_RELEASE_VERIFICATION — complete physical separate-machine LAN/TLS rehearsal before claiming a finished deliverable. -->

## 5. First vertical slice

1. Render one challenge and collect freehand strokes in a solo browser flow.
2. Submit strokes to a server-side deterministic scorer and show feedback.
3. Add a 1–4-player room, ready state, synchronized timer, and private
   attempts.
4. Persist final submissions and publish the ranked results.
5. Test the complete flow on separate machines before optional features.

Player profiles and personal friends are the authorized user-management increment
around this loop. Basic persisted room chat is now authorized and described in
[the chat contract](room-chat.md); private messages, advanced chat, general
uploads and extra game modes remain out of scope.
See [player profiles](player-profiles.md) for access, avatar validation, presence
and acceptance. Multi-browser profile and chat acceptance are complete; physical
separate-machine LAN/TLS rehearsal remains open above.

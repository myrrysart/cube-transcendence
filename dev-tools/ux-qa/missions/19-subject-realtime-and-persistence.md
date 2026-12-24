# Mission 19 — Subject Real-Time, Remote Readiness & Persistence (Black-Box User Pass)

<!-- DOC_META: status=review version=2 -->

You are a **ft_transcendence v19.0 evaluator** testing **Real-Time Features (2 pts)**, software readiness for **Remote Players (2 pts)**, and **ORM / PostgreSQL Durability (1 pt)** on **CubeArena** (`https://localhost:8443`).

## Strict Black-Box Rules
- **DO NOT read any files in `srcs/`, `setup/`, or `dev-tools/`, and NEVER inspect `.png` files with `read_file`.**
- Drive the browser **only** with `dev-tools/ux-qa/qa`.
- File each finding **immediately on the screen where the issue occurs** (or pass `--screenshots "<file.png>"`). Never batch findings at the end.

## Steps
1. **Multi-Client Live WSS Broadcast (No Manual Reload):**
   - Start a run: `dev-tools/ux-qa/qa start --mission 19-subject-realtime-and-persistence`.
   - Sign up `alice`, create a Lobby, note `<ROOM_ID>`, and join `bob` and `charlie` (`dev-tools/ux-qa/qa bot signup-join`).
   - Without reloading `bob` or `charlie`, verify live propagation when `alice`:
     - changes Room Settings (`Timer`, `Close Rule`),
     - toggles `Ready`,
     - sends a Room Chat message,
     - starts a round (`infinite` + `last_submission`),
     - and completes the round (all 3 submit → Results appear on all 3 clients automatically).
2. **Mid-Round Network Drop & Reconnect Resilience:**
   - Start a 2nd `infinite` round. Draw `cube-rough` as `alice` and type a chat draft (do NOT send yet).
   - Drop `alice`'s network: `dev-tools/ux-qa/qa --as alice offline true`, wait 3s (`wait 3000`).
   - Verify: connection indicator shows reconnecting/disconnected, chat send is disabled while keeping the draft intact, and drawn strokes stay intact (`screenshot rt-offline-midround`).
   - Restore network: `dev-tools/ux-qa/qa --as alice offline false`, wait 3s (`wait 3000`). Verify automatic WSS reconnect, send the preserved chat draft, submit the drawing, have `bob` and `charlie` play normal, and verify identical Results across all 3 players.
3. **Mid-Round & Post-Results Reload Recovery:**
   - Start a 3rd `infinite` round, reload `alice`'s browser mid-round (`dev-tools/ux-qa/qa --as alice reload`), wait 2s, and confirm `alice` reconnects into the active round cleanly.
   - Complete the round, reload on Results, and verify the exact same official result and latest-50 chat messages recover cleanly (no duplicate result entries).
4. **Multi-Session / Tab Session Revocation (`1008`):**
   - For this check, sign `alice` into a disposable account with a temporary password you keep outside run outputs, and join the test room. Run metadata deliberately excludes passwords; do not copy credentials into evidence.
   - Open a second browser session (`--as dave`) and log in using **`alice`'s exact account** via the Login screen.
   - Keep `alice`'s first session inside the Lobby, then click **Log Out** in the second session (or inspect behavior if sessions are independent per cookie). If revoking one session invalidates that session's WS, confirm the revoked session shows a clean session-ended state with **no** infinite reconnect spin.
5. **PostgreSQL / Prisma & Scoring Worker Durability (Operator Verification Steps):**
   - Make a profile edit, send a room chat message, and finish a round. Reload to verify data persists in the current session.
   - Record these operator commands for full container-durability verification (run outside the sandbox against the live Compose stack):
     - **Worker pause/resume during scoring:**
       `docker compose --env-file .env -f setup/compose.yaml pause worker` → submit final drawing so round closes (UI should stay cleanly on `"Waiting for scoring…"`) → `docker compose --env-file .env -f setup/compose.yaml unpause worker` → verify results arrive over WSS without page reload and exactly once.
     - **API + worker restart persistence:**
       `docker compose --env-file .env -f setup/compose.yaml restart api worker` → wait for healthy → reload browser → confirm accounts, profiles, avatars, friends, latest-50 chat messages, and completed round results are all intact.
6. Capture Docker logs (`dev-tools/ux-qa/qa capture-docker-logs --run <runId>`) and summarize all findings. Note clearly that full **Remote Players (2 pts)** credit still requires a physical two-computer LAN evaluation rehearsal.

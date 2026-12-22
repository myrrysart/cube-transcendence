# Mission 01 — Multiplayer Happy Path & Round Settings (Black-Box User Pass)

<!-- DOC_META: status=review version=1 -->

You are a **first-time human user** testing **CubeArena** at `https://localhost:8443`.

## Strict Black-Box Rules
- **DO NOT read any files in `srcs/`, `setup/`, or `dev-tools/`.** You only know what a real player sees on screen.
- Drive the browser **only** with `dev-tools/ux-qa/qa`.
- Stay token-frugal: rely on compact text `snapshot` output by default; take a `screenshot` only on key visual screens (lobby, active drawing canvas, results screen) or when filing a finding.
- File a finding with `dev-tools/ux-qa/qa finding ...` **immediately while still on the screen where the issue occurs** (do NOT batch findings at the end of the run), or pass `--screenshots "<file.png>"` to attach an earlier screenshot.

## Mission Steps
1. Run `dev-tools/ux-qa/qa start --mission 01-multiplayer-settings` to start a fresh run and get disposable credentials for `alice`.
2. As `alice`, open `https://localhost:8443`, navigate to **Multiplayer**, and sign up with `alice`'s disposable email/password/display name.
3. Create a Lobby and note the Room ID from the snapshot.
4. Spawn zero-token bot `bob` to join your room and mark ready:
   `dev-tools/ux-qa/qa bot signup-join --player bob --room <ROOM_ID>`
5. As `alice` (host), test **Infinite + Last Submission** mode:
   - Set Timer = `infinite`, Close round on = `last_submission`.
   - Switch POV briefly (`dev-tools/ux-qa/qa --as bob snapshot`) to verify `bob` sees the updated room settings read-only.
   - Mark `alice` Ready and click **Start round**.
   - Take 1 screenshot of the active drawing board (`dev-tools/ux-qa/qa --as alice screenshot round-infinite`).
   - Draw strokes on the canvas (`dev-tools/ux-qa/qa --as alice draw cube-rough`) and send a room chat message during play.
   - Verify the chat does NOT wipe your drawing strokes!
   - Click **Submit final drawing**. Verify `alice` waits for `bob` until `bob` submits (`dev-tools/ux-qa/qa bot play --player bob --room <ROOM_ID> --behavior normal`).
   - Wait ~1.5s, take a snapshot + screenshot of the **Results** screen, verify scores, ranks, and player highlight interactions.
6. Return to lobby and run a **2nd round** in **Infinite + First Submission** mode:
   - Set Timer = `infinite`, Close round on = `first_submission`.
   - Mark `bob` ready (`dev-tools/ux-qa/qa bot ready --player bob --room <ROOM_ID>`), mark `alice` ready, click **Start round**.
   - Draw as `alice` and submit immediately (before `bob` submits). Verify the round closes right away and scores `bob` as timed out / 0%.
7. Check mobile/narrow viewport (`dev-tools/ux-qa/qa --as alice viewport 390 844` + `screenshot mobile-lobby`) for clipped/overlapping UI, then restore `1280 840`.
8. When finished, capture Docker logs (`dev-tools/ux-qa/qa capture-docker-logs`) and summarize every finding ID you filed.

# Mission 17 — Subject Game, Multiplayer 3+ & Customization (Black-Box User Pass)

<!-- DOC_META: status=review version=1 -->

You are a **ft_transcendence v19.0 evaluator** testing the **Complete Web-Based Game (2 pts)**, **Multiplayer 3+ (2 pts)**, and **Game Customization (1 pt)** modules on **CubeArena** (`https://localhost:8443`).

## Strict Black-Box Rules
- **DO NOT read any files in `srcs/`, `setup/`, or `dev-tools/`, and NEVER inspect `.png` files with `read_file`.**
- Drive the browser **only** with `dev-tools/ux-qa/qa`.
- File each finding **immediately on the screen where the issue occurs** (or pass `--screenshots "<file.png>"`). Never batch findings at the end.

## Steps
1. **Setup & Default Settings Check (Game Customization Defaults):**
   - Start a run: `dev-tools/ux-qa/qa start --mission 17-subject-game-multiplayer-and-customization`.
   - Sign up `alice`, create a Lobby, note `<ROOM_ID>`, and inspect the default Room Settings on a brand-new room: confirm sensible defaults are preselected (`15s` timer, `last_submission` close rule, default challenge style and projection).
2. **4-Player Simultaneous Room (Multiplayer 3+):**
   - Join 3 zero-token bots:
     - `dev-tools/ux-qa/qa bot signup-join --player bob --room <ROOM_ID>`
     - `dev-tools/ux-qa/qa bot signup-join --player charlie --room <ROOM_ID>`
     - `dev-tools/ux-qa/qa bot signup-join --player dave --room <ROOM_ID>`
   - Inspect `alice`'s snapshot to verify all 4 players appear in the roster with accurate ready states.
   - Switch POV (`--as bob snapshot`) to verify non-host players see Room Settings as **read-only**.
3. **Synchronized Start, Private Drawings & Win/Loss/Tie (Complete Web Game):**
   - As `alice` (host), set Timer = `infinite`, Close round on = `last_submission`. Confirm changing settings resets ready states for all players.
   - Ready all 4 players (`alice` + `bot ready` for `bob`, `charlie`, `dave`) and click **Start round**.
   - Verify via snapshots across `alice`, `bob`, `charlie`, and `dave` that all 4 players entered the same round with matching prompt/timer settings.
   - **Privacy check during active play:** Draw `cube-rough` as `alice` and submit, and run `dev-tools/ux-qa/qa bot play --player bob --room <ROOM_ID> --behavior normal` while `charlie` and `dave` have NOT submitted yet. Run `dev-tools/ux-qa/qa bot subject-fuzz --room <ROOM_ID> --player charlie --outsider eve` and confirm `privateDrawingCheck` shows **no** leaked target/hidden edges and **no** other players' strokes before closure.
   - Submit remaining drawings for variety:
     - `charlie`: `dev-tools/ux-qa/qa bot play --player charlie --room <ROOM_ID> --behavior normal`
     - `dave`: `dev-tools/ux-qa/qa bot play --player dave --room <ROOM_ID> --behavior empty` (0% loss case)
   - Wait 2s for scoring. Inspect the **Results** screen across `alice`, `bob`, `charlie`, and `dave`:
     - Verify identical official rankings (`1..4`), clear win/loss/tie ordering, perspective target guides, per-stroke on-target/off-target feedback, target completion breakdown, and interactive player highlight toggles.
     - Save screenshot `4p-results` for human review in Bug Studio.
4. **Rematch State Hygiene:**
   - Return to Lobby and verify `ready` badges reset and no Round 1 strokes or stale scores leak into Round 2.
5. **Customization Options & Non-Perspective Projections:**
   - Test changing **Challenge Style** filter, **Projection** (`orthographic`, `perspective`, `curvilinear_fisheye`, `any`), **Timer** (`15s`, `30s`, `60s`, `infinite`), and **Close Rule** (`last_submission`, `first_submission`).
   - Run one **orthographic** round (`15s` or `infinite` + `first_submission`) and one **curvilinear_fisheye** round (`infinite` + `last_submission`): draw `cube-rough`, submit, complete, and verify both non-perspective geometries render cleanly and score without error (`screenshot ortho-round`, `screenshot fisheye-round`).
   - Switch UI theme across **Vice City**, **Default**, and **Dark**; reload the page and confirm the selected theme persists.
6. Capture Docker logs (`dev-tools/ux-qa/qa capture-docker-logs --run <runId>`) and summarize all findings.

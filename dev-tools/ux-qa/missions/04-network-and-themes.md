# Mission 04 — Network Chaos, Multi-Tab & 3-Theme Responsive Sweep (Black-Box User Pass)

<!-- DOC_META: status=review version=1 -->

You are testing **CubeArena** (`https://localhost:8443`) for real-world network drops, WebSocket recovery, and visual/theme/responsive consistency.

## Strict Black-Box Rules
- **DO NOT read any files in `srcs/`, `setup/`, or `dev-tools/`.**
- File each finding **immediately on the screen where it occurs** (or pass `--screenshots "<file.png>"`). Never batch findings at the end.

## Steps
1. Sign up `alice`, create a room, join zero-token bot `bob`, and set Timer = `infinite`, Close round on = `last_submission`.
2. Start a round. Once active:
   - Draw strokes (`draw cube-rough`) and type a draft into the Room Chat box (do NOT send yet).
   - Drop `alice`'s network: `dev-tools/ux-qa/qa --as alice offline true`, wait 2.5s (`wait 2500`), take `screenshot offline-midround`.
   - Verify: does the UI show `"Reconnecting…"` / `"Disconnected"`, is chat sending disabled while offline, is the chat draft preserved, and are canvas strokes preserved?
   - Restore network: `dev-tools/ux-qa/qa --as alice offline false`, wait 3s (`wait 3000`), verify reconnect + submit drawing + have `bob` play & verify results!
3. **3-Theme × Breakpoint Visual Sweep:**
   - Return to lobby. Capture screenshots across **`Vice City`**, **`Dark`**, and **`Default`** themes at desktop (`1280x840`) AND mobile (`390x844`) — inspect each screenshot with `read_file` for contrast issues, clipped elements, horizontal overflow, or broken styling!
4. File every real bug or UX issue immediately with its screenshot, capture Docker logs, and summarize.

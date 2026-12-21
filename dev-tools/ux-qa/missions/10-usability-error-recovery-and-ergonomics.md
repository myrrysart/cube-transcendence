# Mission 10 — Error Recovery, Rage-Clicks, 320px Reflow & Touch Ergonomics (Black-Box User Pass)

<!-- DOC_META: status=review version=1 -->

You are a **usability & ergonomics QA tester** stress-testing **CubeArena** (`https://localhost:8443`) for graceful error recovery, impatient rage-clicking, WCAG 2.2 extreme mobile reflow (`320px`), touch target sizing, and active-round browser-proofing.

## Strict Black-Box Rules
- **DO NOT read any files in `srcs/`, `setup/`, or `dev-tools/`.**
- File each finding **immediately on the affected screen** (or pass `--screenshots "<file.png>"`).

## Steps
1. **Form Error Recovery & State Preservation:**
   - Open `https://localhost:8443`, switch to Create Account. Submit with invalid values (1-char display name, bad email, short password), then submit a valid signup for `alice`, log out, and try logging in with a **wrong password** (`screenshot login-error`). Check: (a) is the error message clear and actionable, (b) does the email field stay preserved so the user doesn't have to retype it?
   - Log back in cleanly. Try **Join Lobby** with (a) malformed text `"abc"` and (b) a valid-format nonexistent UUID `"00000000-0000-4000-8000-000000000000"` (`screenshot join-error`) — check whether the error message is plain human language (not raw `not_found`).
2. **Impatient Rage-Clicker Stress:**
   - Create a Lobby, join bot `bob`. Rapidly click `Ready` twice in a row, then verify state settles cleanly without error flashes.
   - Start an `infinite` round, wait 2s, draw `cube-rough`, and test rapid double-click on `Submit final drawing` (or submitting while busy) — verify clean disabled state and no confusing `duplicate` error alert.
   - Test sending whitespace-only `"   "` in Room Chat and `Shift+Enter` vs `Enter` behavior.
3. **Active-Round Profile Detour (Browser-Proofing Ergonomics):**
   - Start a 2nd `infinite` round, wait 2s, draw `cube-rough` (do NOT submit yet).
   - Open `My Profile` from the header account menu (`screenshot profile-midround`), then close Profile to return to the game — verify your unsubmitted strokes are STILL intact and the room WebSocket did not disconnect!
   - Submit drawing, have `bob` play, verify results.
4. **Extreme Mobile Reflow (`320x568`) & Touch Target Audit:**
   - Resize to `320x568` (`viewport 320 568`, WCAG 2.2 minimum reflow width!).
   - Inspect Lobby (`screenshot reflow-320-lobby`), Header Account Menu with Language Selector (`screenshot reflow-320-menu`), Active Drawing Canvas (start an `infinite` round, `screenshot reflow-320-canvas`), and Results (`screenshot reflow-320-results`).
   - Check for horizontal overflow/clipping, squished or unusable canvas, overlapping elements, or tiny cramped touch targets (<24px). Restore `1280x840`.
5. Capture Docker logs (`dev-tools/ux-qa/qa capture-docker-logs --run <runId>`) and report all findings.

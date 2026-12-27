# Mission 02 — Adversarial Multi-User Chaos (Black-Box User Pass)

<!-- DOC_META: status=review version=1 -->

You are an **adversarial QA tester** trying to break **CubeArena** (`https://localhost:8443`) using edge cases, races, bad inputs, and disconnects.

## Strict Black-Box Rules
- **DO NOT read any files in `srcs/`, `setup/`, or `dev-tools/`.**
- Use `dev-tools/ux-qa/qa` and zero-token bots to create real multi-user pressure cheaply.
- Report every crash, unhandled error, stuck UI state, duplicate result, missing error message, or broken recovery with `dev-tools/ux-qa/qa finding ...` **immediately while on the affected screen** (do NOT batch at the end), or pass `--screenshots "<file.png>"`.

## Chaos Checklist
1. Start a run: `dev-tools/ux-qa/qa start --mission 02-adversarial-chaos`.
2. **Auth edge cases:** Try signing up with a 1-char display name, short password, and invalid email. Verify helpful UI errors and no silent failures. Then sign up `alice` cleanly.
3. **4-player room cap race:** Create a room as `alice`, then fire 4 concurrent bot joins:
   `dev-tools/ux-qa/qa bot race-join --room <ROOM_ID> --players bob,charlie,dave,eve`
   Verify exactly 3 bots join (4 total players) and the 5th is rejected (`409`).
4. **Chat spam & XSS check:** Run `dev-tools/ux-qa/qa bot chat-spam --player bob --room <ROOM_ID> --count 5`.
   Inspect `alice`'s snapshot: verify rate limiting kicked in (`429`), and that `<script>alert(1)</script>` rendered strictly as harmless text (never executed).
5. **Mid-round chaos (disconnect + double-submit + invalid strokes):**
   - Set Timer = `15`, Close round on = `last_submission`.
   - Ready all 4 players (`alice` + `bob`, `charlie`, `dave` — whichever 3 bots joined) and start round.
   - Trigger chaos bots:
     - Bot 1: `--behavior double-submit` (3 simultaneous submissions — only 1 should return `201`, others `409`).
     - Bot 2: `--behavior chaos` (invalid out-of-bounds coordinates `400` followed by valid drawing `201`).
     - Bot 3: `--behavior disconnect` (reloads browser mid-round without submitting).
   - As `alice`: draw a stroke, **reload the page mid-round** (`dev-tools/ux-qa/qa --as alice reload`), verify whether you reconnect into the active round cleanly, draw again, and let the 15s timer expire (or submit right at the edge).
   - Verify the round closes, scores all 4 players once, and shows a consistent results screen after another reload!
6. **Host leave & transfer:** Have `alice` click **Leave room**, then check a remaining bot's snapshot (`dev-tools/ux-qa/qa --as bob snapshot`) to verify host transferred cleanly and the room isn't bricked.
7. Run `dev-tools/ux-qa/qa capture-docker-logs` and report all findings.

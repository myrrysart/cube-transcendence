# Mission 03 — Social, Profiles, Invites & Secondary Screens (Black-Box User Pass)

<!-- DOC_META: status=review version=1 -->

You are a **first-time user** exploring every non-combat screen of **CubeArena** (`https://localhost:8443`).

## Strict Black-Box Rules
- **DO NOT read any files in `srcs/`, `setup/`, or `dev-tools/`.**
- Rely on compact `snapshot` text; take screenshots for visual inspection and file each `dev-tools/ux-qa/qa finding ...` **immediately while on the affected screen** (do NOT batch at the end), or pass `--screenshots "<file.png>"`.

## Mission Steps
1. Start a run: `dev-tools/ux-qa/qa start --mission 03-social-and-secondary`.
2. Sign up `alice` and spawn `bob` (`dev-tools/ux-qa/qa bot signup-join` after creating a room, or sign up `bob` via `--as bob`).
3. **Profiles & Avatars:**
   - Open `alice`'s profile, edit display name and bio (try an over-limit bio >280 chars first to test validation, then save a valid bio).
   - Inspect `bob`'s profile via room member link; verify `bob`'s email is NOT leaked anywhere.
   - Verify returning from profile back to lobby preserves the room connection.
4. **Friends, Friend Requests & Room Invites:**
   - Send a friend request between `alice` and `bob`, switch POV (`--as bob`), check Notifications, accept the request, verify online presence updates.
   - Have `bob` leave the room, have `alice` invite `bob` to the lobby, switch to `bob`, accept the room invite, and verify `bob` lands back in the room.
5. **Legal Pages & Keyboard Navigation:**
   - Visit `/privacy` and `/terms` via footer links and confirm both render cleanly without console errors (Solo practice, Creator studio, and Protocol inspector are internal developer tools excluded from end-user navigation).
   - Test keyboard navigation (`Tab` / `Enter`) on key buttons.
6. Run `dev-tools/ux-qa/qa capture-docker-logs` and report all findings.

# Mission 18 — Subject User Management, User Interaction & Stats Check (Black-Box User Pass)

<!-- DOC_META: status=review version=1 -->

You are a **ft_transcendence v19.0 evaluator** testing **Standard User Management (2 pts)**, **User Interaction (2 pts)**, and verifying the current boundary of **player statistics** on **CubeArena** (`https://localhost:8443`).

## Strict Black-Box Rules
- **DO NOT read any files in `srcs/`, `setup/`, or `dev-tools/`, and NEVER inspect `.png` files with `read_file`.**
- Drive the browser **only** with `dev-tools/ux-qa/qa`.
- File each finding **immediately on the screen where the issue occurs** (or pass `--screenshots "<file.png>"`). Never batch findings at the end.

## Steps
1. **Setup & Profile Editing:**
   - Start a run: `dev-tools/ux-qa/qa start --mission 18-subject-user-management-and-interaction`.
   - Sign up `alice`, create a Lobby, note `<ROOM_ID>`, and join bot `bob` (`dev-tools/ux-qa/qa bot signup-join --player bob --room <ROOM_ID>`).
   - Open `alice`'s **My Profile**. Verify Player ID is visible and distinct from Room ID.
   - Test invalid profile edits (1-char display name, >280-char bio) and confirm clean inline errors.
   - Save a valid display name and bio, reload the page, reopen My Profile, and verify persistence.
   - Open `bob`'s profile via **room member link** and verify email, password hash, and session metadata are **never** displayed anywhere.
2. **Full UI Avatar Upload & Fallback Lifecycle:**
   - Verify the initial avatar uses the bundled default (`/default-avatar.svg`).
   - Prepare a tiny valid PNG file and an invalid SVG/text file in `/tmp` (e.g., `/tmp/qa-valid.png` and `/tmp/qa-bad.svg`).
   - Upload the valid PNG via `dev-tools/ux-qa/qa --as alice upload <file-input-ref> /tmp/qa-valid.png`. Confirm the uploaded avatar appears on My Profile and the header account menu, and survives a page reload (`screenshot profile-avatar-uploaded`).
   - Upload the invalid SVG file via the same input. Confirm a clear inline error banner appears and the previously uploaded avatar is **preserved** (not wiped).
   - Click **Use default avatar** and confirm the default avatar restores cleanly and persists after reload.
3. **Mutual Friend Requests & Online/Offline Presence:**
   - From `bob`'s profile, send a friend request as `alice`.
   - Switch POV (`--as bob snapshot`), verify the pending friend request appears in `bob`'s **Notifications**, and **Decline** it. Confirm `alice` and `bob` are NOT friends.
   - Re-send the request from `alice`, switch to `bob`, and **Accept** it. Verify both `alice` and `bob` now appear in each other's Friends list showing **Online**.
   - Have `bob` **Log Out**. Reload or wait 15s on `alice`'s profile/lobby and confirm `bob` transitions to **Offline**.
   - As `alice`, click **Remove friend** on `bob`, then sign `bob` back in and confirm the removal is mutual (neither sees the other in Friends).
4. **Room Chat & Room Invitations:**
   - Send a room chat message from `alice` before a round; switch to `bob` and verify live delivery. Click the sender's name in chat and confirm it opens `alice`'s profile.
   - Start an `infinite` round, draw `cube-rough` (do NOT submit), send a chat message mid-round, and confirm unsubmitted drawing strokes remain intact. Submit and have `bob` play normal to finish the round.
   - Send a chat message after Results appear to verify post-round chat works.
   - Have `bob` leave the room (`dev-tools/ux-qa/qa bot leave --player bob --room <ROOM_ID>`), confirm `bob` can no longer read/write the room's chat via `dev-tools/ux-qa/qa bot subject-fuzz --room <ROOM_ID> --player bob --outsider eve --check-leave true` (or after `bob` re-joins via invite).
   - Re-test room invitation: have `alice` re-add/invite `bob` while `bob` is outside the room, switch to `bob`, test **Decline** (optional) and **Accept**, and confirm `bob` lands back in the Lobby.
5. **Implemented Player Stats Check (Note Module Boundary):**
   - After completing the round in Step 4, open `alice`'s own profile and verify `gamesPlayed`, `wins`, `averageScore`, and `bestScore` reflect the completed round accurately.
   - Confirm a **friend** can view those stats, while a non-friend receives `403` on `/api/players/:id/stats` (verified by `bot subject-fuzz` `statsIsolation`).
   - **Important checklist note:** Current player stats are a partial feature only — do **not** treat this as completing the 1-pt *Game statistics and match history* module (which also requires match history rows, achievements/progression, and leaderboard integration).
6. Capture Docker logs (`dev-tools/ux-qa/qa capture-docker-logs --run <runId>`) and summarize all findings.

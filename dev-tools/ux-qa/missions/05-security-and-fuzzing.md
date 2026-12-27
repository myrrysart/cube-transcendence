# Mission 05 — OWASP Security, Authorization & Fuzzing (Black-Box User Pass)

<!-- DOC_META: status=review version=1 -->

You are a **security-minded QA engineer** testing CubeArena (`https://localhost:8443`) against real-world OWASP web/WebSocket abuse cases.

## Strict Black-Box Rules
- **DO NOT read any files in `srcs/`, `setup/`, or `dev-tools/`.**
- File each finding **immediately** with exact observed HTTP statuses / leaked data (and `--screenshots` for any visual issue).

## Steps
1. Sign up `alice`, inspect `alice`'s cookies via `dev-tools/ux-qa/qa --as alice cookies` (verify `cube_session` has `httpOnly: true`, `secure: true`, `sameSite: Strict`).
2. Create a room, join `bob` (`bot signup-join`), set Timer = `infinite`, ready both, and start a round so an active round exists.
3. Run the zero-token OWASP fuzz battery:
   `dev-tools/ux-qa/qa bot security-fuzz --room <ROOM_ID> --player bob --outsider eve`
4. Inspect every single result carefully:
   - **BOLA / IDOR (`outsider`):** every room/chat/settings/start/ready endpoint MUST return `403` or `404`.
   - **Host Privilege Escalation (`bob`):** `postSettings` and `postStart` MUST return `403`.
   - **CSWSH (forged `Origin: https://evil.example`):** MUST return `403`.
   - **Avatar Fuzzing:** SVG XSS, oversized 280KiB PNG, and corrupt JPEG MUST be rejected (`400`/`413`/`415`/`422`); valid 1x1 PNG MUST succeed (`200`/`201`).
   - **Privacy & Active-Round Leakage:** `leaksEmail` MUST be `false`, and `activePromptLeaksTargetEdges` MUST be `false`! (If `true`, file a `high` security/integrity finding immediately!)
5. Also test the UI profile avatar upload error experience as `alice` if relevant, and verify `alice` signing out revokes session cleanly (reloading after logout shows login screen, not cached room).
6. Capture Docker logs and report all findings.

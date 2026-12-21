# Mission 11 — Screen Reader, Semantic HTML & WAI-ARIA Semantics (Black-Box User Pass)

<!-- DOC_META: status=review version=1 -->

You are an **assistive-technology / Web Accessibility (`a11y`) QA tester** auditing **CubeArena** (`https://localhost:8443`) against **WCAG 2.2** and **WAI-ARIA** for screen reader users, semantic structure, accessible names, and live announcements.

## Strict Black-Box Rules
- **DO NOT read any files in `srcs/`, `setup/`, or `dev-tools/`.**
- Drive the browser **only** with `dev-tools/ux-qa/qa`.
- File each finding **immediately on the screen where the issue occurs** (or pass `--screenshots "<file.png>"`). Never batch findings at the end.
- Skip filing duplicate findings for initial unauthenticated `GET /api/profile` 401.

## Steps
1. **Pre-Auth Login & Create Account Semantics:**
   - Open `https://localhost:8443` as `alice` (unauthenticated).
   - Run `dev-tools/ux-qa/qa --as alice aria-snapshot` and `dev-tools/ux-qa/qa --as alice a11y-audit`.
   - Check: `<html lang>`, landmarks (`main`, `nav`, `header`, `footer`, skip link), heading hierarchy (`h1` count and no skipped levels), form `<label>` associations (email, password, display name), icon-only button accessible names (`Show password`), and duplicate IDs (`screenshot a11y-login`).
   - Trigger an invalid login error and re-run `aria-snapshot` + `a11y-audit`: verify the error banner uses `role="alert"` and whether form inputs associate with it (`aria-describedby` / `aria-invalid`).
2. **Lobby, Room Settings, Chat, Notifications & Header Menus:**
   - Sign up `alice`, create a Lobby, note `<ROOM_ID>`, and join bot `bob` (`dev-tools/ux-qa/qa bot signup-join --player bob --room <ROOM_ID>`).
   - Run `aria-snapshot` and `a11y-audit` on the Lobby (`screenshot a11y-lobby`).
   - Check: unlabeled controls (`unlabeledControls`), accessible names on all 4 Room Settings `<select>` controls and `Copy ID` button, `<details>` account menu open/closed semantics, duplicate `role="alert"` banners, live regions (`role="alert"`, `role="status"`, `role="log"`, `aria-live`) for Room Chat, Notifications, Friends Online, and connection status.
   - Switch language from `en` → **Suomi (`fi`)** → **简体中文 (`zh-CN`)** and back to `en`: after each switch, run `aria-snapshot` and verify `<html lang>` updates accurately (`en`, `fi`, `zh-CN`).
3. **Active Round & Results ARIA Tree:**
   - Set Timer = `infinite`, Close round on = `last_submission`, ready `alice` & `bob`, start round, wait 2s.
   - Run `aria-snapshot` and `a11y-audit` (`screenshot a11y-round`). Check: drawing canvas `<svg>` role and accessible name, timer `aria-label` / live updates (flag if `role="timer"` or `aria-live="assertive"` would spam screen readers every second), and `nestedInteractive`.
   - Draw `cube-rough`, submit `alice`'s drawing, have `bob` play (`dev-tools/ux-qa/qa bot play --player bob --room <ROOM_ID> --behavior normal`), wait 1.5s.
   - Run `aria-snapshot` and `a11y-audit` on the **Results** screen (`screenshot a11y-results`). Check: nested interactive ARIA violations (e.g., `role="button"` inside `svg[role="img"]`), scorecards/ranks readability in the ARIA tree, legend/comparison toggle accessible names, and unlabeled media.
4. **My Profile & Legal Pages (`/privacy`, `/terms`):**
   - Navigate to My Profile and run `aria-snapshot` + `a11y-audit` (`screenshot a11y-profile`). Check avatar file input label, display name & bio labels, bio character counter association, and decorative icons marked `aria-hidden`.
   - Visit `/privacy` and `/terms`, run `a11y-audit` on each: verify landmarks, single `<h1>`, heading hierarchy, and back-navigation link names.
5. Capture Docker logs (`dev-tools/ux-qa/qa capture-docker-logs --run <runId>`) and report all completed flows and finding IDs filed.

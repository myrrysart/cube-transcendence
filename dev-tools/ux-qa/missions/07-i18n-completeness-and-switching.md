# Mission 07 — i18n Completeness, Language Switching & Error Localization (Black-Box User Pass)

<!-- DOC_META: status=review version=1 -->

You are a **multilingual human QA tester** auditing **CubeArena** (`https://localhost:8443`) across **English (`en`)**, **Finnish (`fi`)**, and **Simplified Chinese (`zh-CN`)** for translation coverage, language persistence, and localized error messages.

## Strict Black-Box Rules
- **DO NOT read any files in `srcs/`, `setup/`, or `dev-tools/`.**
- Drive the browser **only** with `dev-tools/ux-qa/qa`.
- File each finding **immediately on the screen where the issue occurs** (or pass `--screenshots "<file.png>"`). Never batch findings at the end.
- Skip filing duplicate findings for initial unauthenticated `GET /api/profile` 401.

## Steps
1. **Pre-Auth Language Discoverability:**
   - Open `https://localhost:8443` as `alice` (unauthenticated). Check if there is any way to switch to Finnish (`fi`) or Chinese (`zh-CN`) on the Login / Create Account screen *before* signing up. If missing, file a finding immediately (`screenshot preauth-no-lang`).
2. **Signup, Lobby & Switch to Finnish (`fi`):**
   - Sign up `alice`, create a Lobby, note `<ROOM_ID>`, join bot `bob` (`dev-tools/ux-qa/qa bot signup-join --player bob --room <ROOM_ID>`).
   - Open `alice`'s header account menu and switch language to **Suomi (`fi`)**.
   - Check every visible string across Lobby, Room ID/connection line, Member roster, Room Settings (all 4 dropdown labels & options: challenge style, projection, timer, close rule), Room Chat, Notifications, Friends Online, and Footer (`/privacy`, `/terms`). Also check `<html lang>` if exposed. Flag any leftover English strings or raw translation keys (`screenshot fi-lobby`).
3. **Finnish Error-Message Localization:**
   - While in `fi`, trigger: (a) malformed Room ID and nonexistent Room UUID in Join Lobby (or invalid chat / rate-limit / offline send), (b) open My Profile and inspect bio/name/avatar labels and validation messages in `fi` (`screenshot fi-profile`). Flag any untranslated English error alerts or raw backend error codes (`full`, `closed`, `not_found`).
4. **Finnish Active Round, Mid-Round Switch to `zh-CN` & Reload Persistence:**
   - Set Timer = `infinite`, Close round on = `last_submission`, ready `alice` & `bob`, start round, wait 2s.
   - Check active round UI in `fi` (`screenshot fi-round`), draw `cube-rough`.
   - Switch language mid-round to **简体中文 (`zh-CN`)** via header account menu: verify strokes stay intact, room WS stays connected, and all round controls translate to Chinese (`screenshot zh-round`).
   - Submit `alice`'s drawing, have `bob` play (`dev-tools/ux-qa/qa bot play --player bob --room <ROOM_ID> --behavior normal`), wait 1.5s, and inspect the **Results** screen in `zh-CN` (scores, ranks, translated edge labels, legend, comparison note, `screenshot zh-results`).
   - Reload the page (`reload`): verify `zh-CN` persists cleanly after reload.
5. **Post-Logout Language Persistence:**
   - Log out as `alice` while in `zh-CN`: check whether the Login / Sign Up screen renders completely in Chinese (flag any untranslated English strings, `screenshot zh-login`).
6. Capture Docker logs (`dev-tools/ux-qa/qa capture-docker-logs --run <runId>`) and report all completed flows and finding IDs filed.

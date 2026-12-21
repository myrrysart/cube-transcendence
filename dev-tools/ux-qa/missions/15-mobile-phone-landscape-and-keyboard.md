# Mission 15 — Mobile Phone Soft Keyboard, Landscape Rotation & i18n Tight Screens (Black-Box User Pass)

<!-- DOC_META: status=review version=1 -->

You are a **mobile phone edge-case QA tester** auditing **CubeArena** (`https://localhost:8443`) for **on-screen soft keyboard squeeze (`390×480`)**, **phone landscape (`844×390`)**, **mid-round orientation rotation**, and **small phone + Finnish (`fi`) text expansion (`375×667`)**.

## Strict Black-Box Rules
- **DO NOT read any files in `srcs/`, `setup/`, or `dev-tools/`, and NEVER inspect `.png` files with `read_file`.**
- Use deterministic JSON checks (`dev-tools/ux-qa/qa mobile-audit`, `axe-audit`, and `qa audit`) for overflow, overlaps, clipped text, and `canvasMetrics`. Screenshots are saved **strictly for human review in Bug Studio**.
- File each finding **immediately on the screen where the issue occurs** (or pass `--screenshots "<file.png>"`). Never batch findings at the end.
- Skip filing duplicate findings for initial unauthenticated `GET /api/profile` 401.

## Steps
1. **Soft Keyboard Viewport Squeeze (`device iphone-keyboard`, `390×480`):**
   - Open `https://localhost:8443` with `dev-tools/ux-qa/qa --as alice device iphone-keyboard`.
   - Run `mobile-audit` and capture `screenshot phone-kb-login`: check whether the Email/Password fields and `Sign In` button stay reachable without awkward clipping.
   - Sign up `alice`, create a Lobby, join bot `bob`. Open Join Lobby input / Room Chat message textarea, run `mobile-audit`, and capture `screenshot phone-kb-chat`: check whether typing and hitting `Send` stay accessible when viewport height shrinks to `480px`.
   - Open My Profile and inspect Bio editing ergonomics under `390×480` (`screenshot phone-kb-profile`).
2. **Phone Landscape Mode (`device iphone-landscape`, `844×390`):**
   - Switch to `dev-tools/ux-qa/qa --as alice device iphone-landscape`.
   - Run `mobile-audit` on Lobby (`screenshot phone-land-lobby`).
   - Set Timer = `infinite`, Close round on = `last_submission`, ready `alice` & `bob`, start round, wait 2s.
   - Run `mobile-audit` and check `canvasMetrics.fitsInViewport` (is the entire drawing canvas usable without constant scrolling in a `390px`-tall landscape phone?). Run `touch-draw cube-rough` and capture `screenshot phone-land-round`.
   - Submit `alice`, have `bob` play normal, wait 1.5s, run `mobile-audit` and capture `screenshot phone-land-results`.
3. **Mid-Round Portrait ↔ Landscape Rotation:**
   - Switch to `dev-tools/ux-qa/qa --as alice device iphone-14` (`390×844`), return to lobby, start a new `infinite` round.
   - Run `touch-draw cube-rough` in portrait, then simulate rotating the phone via `dev-tools/ux-qa/qa --as alice viewport 844 390` (`screenshot phone-rotate-land`), then rotate back via `viewport 390 844` (`screenshot phone-rotate-port`).
   - Verify unsubmitted strokes survive rotation intact, the canvas resizes cleanly without distortion, and submission succeeds.
4. **Small Phone + Finnish (`fi`) 30–50% Text Expansion (`device iphone-se`, `375×667`):**
   - Switch to `dev-tools/ux-qa/qa --as alice device iphone-se`, open account menu, switch language to **Suomi (`fi`)**.
   - Run `mobile-audit` on Lobby (`screenshot phone-fi-lobby`), start an `infinite` round (`screenshot phone-fi-round`), submit + have `bob` play (`screenshot phone-fi-results`).
   - Check `horizontalOverflow`, `clippedText`, `crowdedTargets`, header overflow, and circular timer ring label fit in Finnish on `375px` width.
5. Capture Docker logs (`dev-tools/ux-qa/qa capture-docker-logs --run <runId>`), and report all completed flows and finding IDs filed (do NOT read PNGs — screenshots stay for human review in Bug Studio).

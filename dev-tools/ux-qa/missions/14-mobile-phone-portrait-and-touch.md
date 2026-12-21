# Mission 14 — Mobile Phone Portrait Experience & Touch Drawing (Black-Box User Pass)

<!-- DOC_META: status=review version=1 -->

You are a **mobile phone user QA tester** auditing **CubeArena** (`https://localhost:8443`) with real touch emulation (`hasTouch: true`, `isMobile: true`, mobile User-Agent) on **iPhone 14 (`390×844`)** and **iPhone SE (`375×667`)** portrait screens.

## Strict Black-Box Rules
- **DO NOT read any files in `srcs/`, `setup/`, or `dev-tools/`, and NEVER inspect `.png` files with `read_file`.**
- Use deterministic JSON checks (`dev-tools/ux-qa/qa mobile-audit`, `axe-audit`, and `qa audit --viewports iphone-14,iphone-se`) for overflow, overlaps, touch targets, `<16px` iOS inputs, and `touch-action`. Screenshots are saved **strictly for human review in Bug Studio**.
- File each finding **immediately on the screen where the issue occurs** (or pass `--screenshots "<file.png>"`). Never batch findings at the end.
- Skip filing duplicate findings for initial unauthenticated `GET /api/profile` 401.

## Steps
1. **Phone Portrait Pre-Auth (`device iphone-14`, `390×844`):**
   - Run `dev-tools/ux-qa/qa --as alice device iphone-14` and `dev-tools/ux-qa/qa --as alice goto https://localhost:8443`.
   - Run `dev-tools/ux-qa/qa --as alice mobile-audit` and capture `screenshot phone-login`.
   - Inspect: `viewportMeta.blocksZoom`, `horizontalOverflow`, `iosAutoZoomInputs` (`< 16px` font-size triggers unwanted zoom on iOS Safari), header layout crowding, `smallTouchTargets` (`< 44×44px`), and `crowdedTargets` (`< 8px` gap).
2. **Lobby, Room Settings & Chat on `iphone-14`:**
   - Sign up `alice`, create a Lobby, note `<ROOM_ID>`, and join bots `bob` and `charlie` (`dev-tools/ux-qa/qa bot signup-join --player bob --room <ROOM_ID>` and `--player charlie`).
   - Run `mobile-audit` and capture `screenshot phone-lobby`.
   - Check: Room ID wrapping/copy button ergonomics, all 4 Room Settings `<select>` controls (tap targets, font size, wrapping), `Ready` / `Start round` / `Leave room` spacing, Room Chat compose/send area, Notifications, and Friends Online stacking.
3. **Active Round Touch Drawing (`touch-draw`):**
   - Set Timer = `infinite`, Close round on = `last_submission`, ready `alice`, `bob`, `charlie`, start round, wait 2s.
   - Run `mobile-audit` to inspect `canvasMetrics` (`width`, `height`, `fitsInViewport`, `touchAction`) and capture `screenshot phone-round-empty`.
   - Test **`touch-draw vertical-drag`** (simulates finger swipe vertically down the canvas) — check whether `pageScrolledDuringDraw` is `true` (scroll hijacking bug!) or `touchAction` is missing `none`.
   - Run **`touch-draw cube-rough`** and capture `screenshot phone-round`. Check that strokes actually rendered and `Clear` vs. `Submit` buttons have comfortable spacing (`>= 8px` gap, `>= 44px` height) so thumbs don't accidentally hit `Clear`.
4. **Multi-Player Results on Phone:**
   - Submit `alice`'s drawing, have `bob` and `charlie` play (`dev-tools/ux-qa/qa bot play --player bob --room <ROOM_ID> --behavior normal` and `--player charlie`), wait 1.5s.
   - Run `mobile-audit` and capture `screenshot phone-results`. Check comparison SVG readability, player highlight touch targets, legend legibility, and scorecard stacking.
5. **Smaller Phone Sweep (`device iphone-se`, `375×667`):**
   - Switch to `dev-tools/ux-qa/qa --as alice device iphone-se`.
   - Run `mobile-audit` and capture screenshots of Lobby (`phone-se-lobby`), My Profile (`phone-se-profile` — avatar upload & bio), `/privacy`, and `/terms`. Check for clipped text, overflow, and crowded buttons on tighter screens.
6. Capture Docker logs (`dev-tools/ux-qa/qa capture-docker-logs --run <runId>`), and report all completed flows and finding IDs filed (do NOT read PNGs — screenshots stay for human review in Bug Studio).

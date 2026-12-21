# Mission 13 — Keyboard Navigation, Focus Management, Reduced Motion & Forced Colors (Black-Box User Pass)

<!-- DOC_META: status=review version=1 -->

You are a **keyboard-only & low-vision Web Accessibility (`a11y`) QA tester** auditing **CubeArena** (`https://localhost:8443`) for **WCAG 2.2** keyboard operability (2.1.1 / 2.1.2 / 2.4.3 / 2.4.7), motion sensitivity (`prefers-reduced-motion`), Windows High Contrast (`forced-colors: active`), reflow (`320x568` / `640x420`), and minimum target size (`24x24px`).

## Strict Black-Box Rules
- **DO NOT read any files in `srcs/`, `setup/`, or `dev-tools/`.**
- Drive the browser **only** with `dev-tools/ux-qa/qa`.
- File each finding **immediately on the screen where the issue occurs** (or pass `--screenshots "<file.png>"`). Never batch findings at the end.
- Always reset media emulation (`dev-tools/ux-qa/qa --as alice media --reduced-motion no-preference --forced-colors none --contrast no-preference`) when finishing.
- Skip filing duplicate findings for initial unauthenticated `GET /api/profile` 401.

## Steps
1. **Keyboard-Only End-to-End Flow (Zero Mouse):**
   - Open `https://localhost:8443` as `alice` (unauthenticated).
   - Walk through Login / Create Account using `dev-tools/ux-qa/qa --as alice press Tab`, `Shift+Tab`, `Enter`, `Space`, and `Escape` (use `fill` only if needed to enter text after confirming focus landed on the field).
   - On every key stop, inspect the returned `activeElement` (`tag`, `role`, `name`, `outline`, `boxShadow`). Flag:
     - Invisible focus indicators (`outline: "0px none ..."` with `boxShadow: "none"`).
     - Illogical tab order (jumping backwards, skipping visible controls, landing on hidden elements).
     - Keyboard traps (unable to exit a modal/menu/control with `Tab` or `Escape`).
     - Menus (`<details>` account menu, theme/language selectors) that do **not** close on `Escape` or fail to restore focus to the trigger.
   - Sign up `alice`, create a Lobby, join bot `bob` (`dev-tools/ux-qa/qa bot signup-join --player bob --room <ROOM_ID>`).
   - Using keyboard alone, traverse: Copy ID, all 4 Room Settings `<select>` controls (test ArrowDown/Up), `Ready`, Room Chat (`Enter` sends vs. `Shift+Enter` newline), and `Start round`.
   - During the Active Round: tab through all round controls (`Clear`, `Submit`, `Leave room`), check whether the drawing canvas has any keyboard drawing alternative or clear accessible notice explaining pointer-only input (`screenshot kbd-round-focus`).
   - Draw `cube-rough` (via `draw cube-rough` solely to advance to Results), submit, have `bob` play (`dev-tools/ux-qa/qa bot play --player bob --room <ROOM_ID> --behavior normal`), wait 1.5s.
   - On **Results**, tab through player highlight controls and verify `Enter` and `Space` toggle player highlights with visible focus rings (`screenshot kbd-results-focus`).
   - Tab to My Profile, `/privacy`, and `/terms` and verify keyboard navigation works end-to-end.
2. **Reduced Motion (`prefers-reduced-motion: reduce`):**
   - Run `dev-tools/ux-qa/qa --as alice media --reduced-motion reduce`.
   - On Lobby and an Active Round (with `15s` timer so countdown animations run), run `dev-tools/ux-qa/qa --as alice a11y-audit` and inspect `runningAnimations`. Flag any decorative glow, pulse, or transition animations that remain running when reduced motion is requested (WCAG 2.3.3) (`screenshot a11y-reduced-motion`).
3. **Forced Colors / Windows High Contrast (`forced-colors: active`):**
   - Run `dev-tools/ux-qa/qa --as alice media --reduced-motion no-preference --forced-colors active`.
   - Capture screenshots of:
     - Lobby (`screenshot a11y-forced-colors-lobby`)
     - Active Round canvas (`screenshot a11y-forced-colors-round`)
     - Results comparison SVG (`screenshot a11y-forced-colors-results`)
     - Login screen (open in a fresh check or after logout, `screenshot a11y-forced-colors-login`)
   - Verify SVG cube strokes, reference guides, button borders, active states, and focus outlines remain visible and do not disappear when custom theme backgrounds/colors are overridden.
4. **Low-Vision Reflow & Minimum Target Size:**
   - Reset media: `dev-tools/ux-qa/qa --as alice media --reduced-motion no-preference --forced-colors none --contrast no-preference`.
   - Test `viewport 640 420` (simulates ~200% zoom on a 1280×840 desktop) and `viewport 320 568` (WCAG 1.4.10 reflow) on Lobby and Results.
   - Run `a11y-audit` at both sizes and inspect `horizontalOverflow` and `smallTargets` (`< 24x24px`, WCAG 2.5.8). Take screenshots if overflow, clipping, or undersized controls appear (`screenshot a11y-reflow-640`, `screenshot a11y-reflow-320`).
5. Capture Docker logs (`dev-tools/ux-qa/qa capture-docker-logs --run <runId>`) and report all completed flows and finding IDs filed.

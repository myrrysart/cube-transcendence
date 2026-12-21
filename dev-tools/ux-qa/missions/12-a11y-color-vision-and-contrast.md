# Mission 12 — Color Vision Deficiency, Non-Color Cues & Contrast (Black-Box User Pass)

<!-- DOC_META: status=review version=1 -->

You are a **Web Accessibility (`a11y`) visual QA tester** auditing **CubeArena** (`https://localhost:8443`) for **Color Vision Deficiency (CVD / color blindness)**, **use of color alone (WCAG 1.4.1)**, and **visual contrast / low-vision legibility (WCAG 1.4.3 / 1.4.11)** using Chromium CDP vision emulation.

## Strict Black-Box Rules
- **DO NOT read any files in `srcs/`, `setup/`, or `dev-tools/`, and NEVER inspect `.png` files with `read_file`.**
- Drive deterministic checks with `dev-tools/ux-qa/qa audit` (Viénot 1999 CVD contrast & stroke-collision math + `axe-core`) and `dev-tools/ux-qa/qa axe-audit`. Screenshots are saved **strictly for human review in Bug Studio**.
- File each finding **immediately on the screen where the issue occurs** (or pass `--screenshots "<file.png>"`). Never batch findings at the end.
- Always reset vision emulation (`dev-tools/ux-qa/qa --as alice vision none`) when finishing.
- Skip filing duplicate findings for initial unauthenticated `GET /api/profile` 401.

## Steps
1. **Pre-Auth & Lobby Status Cues Under Vision Deficiency:**
   - Open `https://localhost:8443` as `alice`, sign up, create a Lobby, note `<ROOM_ID>`.
   - Join bots `bob` and `charlie` (`dev-tools/ux-qa/qa bot signup-join --player bob --room <ROOM_ID>` and `--player charlie`). Leave `charlie` unready if possible or toggle `alice`'s ready state to compare states.
   - Trigger a visible error banner (e.g., malformed Room ID in Join Lobby or empty input validation).
   - Capture screenshots under:
     - `vision none` (`screenshot cvd-lobby-none`)
     - `vision deuteranopia` (`screenshot cvd-lobby-deuteranopia`) — red/green (most common CVD)
     - `vision protanopia` (`screenshot cvd-lobby-protanopia`) — red-weak
     - `vision achromatopsia` (`screenshot cvd-lobby-achromatopsia`) — full grayscale / no color
   - Inspect whether online/offline dots, ready/not-ready states, disabled vs. active buttons (`Start round`), and error banners stay clearly distinguishable **without color alone** (text labels, icons, border weight, or opacity).
2. **Active Round Canvas & Timer Warning States:**
   - Reset `vision none`. Set Timer = `15s`, Close round on = `last_submission`, ready `alice`, `bob`, `charlie`, start round, wait 2s.
   - Draw `cube-rough` as `alice`.
   - Capture `vision deuteranopia` (`screenshot cvd-round-deuteranopia`), `vision protanopia` (`screenshot cvd-round-protanopia`), and `vision achromatopsia` (`screenshot cvd-round-achromatopsia`) showing the drawing canvas (reference face vs. user strokes) and countdown timer (including warning/critical state when low on time).
3. **Multi-Player Results Comparison & Stroke Feedback (Critical CubeArena Check):**
   - Submit `alice`'s drawing (or start a fresh `infinite` round if the `15s` timer expired before capture), have `bob` and `charlie` play (`dev-tools/ux-qa/qa bot play --player bob --room <ROOM_ID> --behavior normal` and `--player charlie`), wait 1.5s for Results.
   - Capture the Results feedback & multi-player comparison SVG under all CVD modes:
     - `vision none` (`screenshot cvd-results-none`)
     - `vision deuteranopia` (`screenshot cvd-results-deuteranopia`)
     - `vision protanopia` (`screenshot cvd-results-protanopia`)
     - `vision tritanopia` (`screenshot cvd-results-tritanopia`) — blue/yellow
     - `vision achromatopsia` (`screenshot cvd-results-achromatopsia`)
   - Evaluate strictly:
     - Are on-target vs. off-target feedback strokes distinguishable without red/green hue alone (e.g., dash pattern, thickness, icon, text summary, legend)?
     - Are `alice`, `bob`, `charlie`, and the target guide lines distinguishable from each other in `deuteranopia`, `protanopia`, `tritanopia`, and `achromatopsia`?
     - Are the player highlight toggles clearly labeled and discoverable?
4. **Low-Vision Blur & Reduced-Contrast Sweep Across All 3 Themes:**
   - Test **Vice City**, **Dark**, and **Default** themes on Lobby, Results, and My Profile:
     - Capture `vision blurredVision` (`screenshot cvd-blur-<theme>`) and `vision reducedContrast` (`screenshot cvd-lowcontrast-<theme>`).
   - Flag faint subtitles, low-contrast placeholders, muted borders, hard-to-read disabled text, or links that disappear under reduced contrast.
5. Reset `dev-tools/ux-qa/qa --as alice vision none`, capture Docker logs (`dev-tools/ux-qa/qa capture-docker-logs --run <runId>`), and report all completed flows and finding IDs filed.

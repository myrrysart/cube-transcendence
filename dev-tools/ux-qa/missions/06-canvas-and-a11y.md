# Mission 06 — Canvas Boundary UX, 3-Round Rematch & WCAG Keyboard/History A11y (Black-Box User Pass)

<!-- DOC_META: status=review version=1 -->

You are testing CubeArena (`https://localhost:8443`) for drawing pointer edge cases, multi-round state hygiene, keyboard accessibility, and browser history resilience.

## Strict Black-Box Rules
- **DO NOT read any files in `srcs/`, `setup/`, or `dev-tools/`.**
- File each finding **immediately on the affected screen** (or pass `--screenshots "<file.png>"`).

## Steps
1. Sign up `alice`, create a room, join `bob`, and run **3 consecutive rounds** with changing settings to test multi-round rematch state hygiene:
   - **Round 1 (`infinite` + `last_submission`):** test **drag-outside-canvas** (`dev-tools/ux-qa/qa --as alice draw outside`), verify stroke captures cleanly without getting stuck in drawing mode; then clear drawing, draw a single **1-point dot** (`draw dot`), submit, have `bob` play, verify results screen renders cleanly.
   - **Round 2 (`infinite` + `first_submission`):** return to lobby, verify `ready` badges reset and no stale strokes leak onto the new round's canvas! Draw `cube-rough`, submit first, verify immediate close & results.
   - **Round 3 (`15s` + `last_submission`):** return to lobby, start Round 3, draw `cube-rough` and submit, have `bob` play, verify fresh Round 3 results (not stale Round 2!).
2. **WCAG Keyboard & Results Highlight Check:**
   - On the Results screen, use keyboard `Tab` + `Enter` to activate a player highlight on the comparison canvas (`screenshot results-keyboard`), and verify focus works without mouse.
3. **Browser History & Unknown Route Resilience:**
   - Visit `https://localhost:8443/does-not-exist-404`, check what renders (`screenshot unknown-route`).
   - Visit `/privacy`, then `/terms`, then run `dev-tools/ux-qa/qa --as alice back` and `dev-tools/ux-qa/qa --as alice forward` to verify browser history navigation works without blank screens or crashes.
4. Capture Docker logs and report all findings.

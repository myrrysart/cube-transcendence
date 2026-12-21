# Mission 08 — Finnish Text Expansion, CJK Typography & Multilingual Input (Black-Box User Pass)

<!-- DOC_META: status=review version=1 -->

You are a **localization (L10n) visual & input QA tester** stress-testing **CubeArena** (`https://localhost:8443`) for Finnish text expansion (30–50% longer strings), Simplified Chinese (CJK) font rendering/line-height, and multilingual Unicode user-generated content.

## Strict Black-Box Rules
- **DO NOT read any files in `srcs/`, `setup/`, or `dev-tools/`.**
- File each finding **immediately on the affected screen** (or pass `--screenshots "<file.png>"`).
- Inspect screenshots with `read_file` to catch real clipping, overflow, tofu (`□`), cramped CJK line-height, or broken wraps.

## Steps
1. Sign up `alice` with a Finnish/Unicode display name (`"Ääkköset Öljy"` — file a finding if valid Unicode names are rejected, then fall back to `"QA Alice"`), create a Lobby, join bot `bob`.
2. **Finnish (`fi`) Expansion Sweep across Breakpoints:**
   - Switch language to **Suomi (`fi`)**.
   - Capture & inspect Lobby + Room Settings + Room Chat at desktop (`1280x840`, `screenshot fi-lobby-desktop`), tablet (`768x1024`, `screenshot fi-lobby-tablet`), and mobile (`390x844`, `screenshot fi-lobby-mobile`). Look for clipped dropdown text, wrapped/broken buttons, or card overflow.
   - Restore `1280x840`. Set Timer = `15`, start a round, wait 2s, take `screenshot fi-round-timer` — inspect the circular SVG countdown ring closely (`GET READY` / `HURRY UP` / `DRAWING SAVED` in Finnish!) for text spilling outside the circle!
   - Submit drawing, let `bob` submit, inspect Finnish Results screen (`screenshot fi-results`).
3. **Simplified Chinese (`zh-CN`) Typography & 3-Theme Sweep:**
   - Return to lobby, switch language to **简体中文 (`zh-CN`)**.
   - Inspect `Vice City` (`screenshot zh-vice`), `Dark` (`screenshot zh-dark`), and `Default` (`screenshot zh-default`) themes at desktop (`1280x840`) and mobile (`390x844`, `screenshot zh-mobile`) for missing glyphs/tofu (`□`), mismatched display-font fallback on headings/timer, cramped CJK line-height, or broken wrapping. Restore `1280x840`.
4. **Multilingual UGC & UTF-16 Boundary Stress:**
   - Open `alice`'s Profile and save a bio containing Finnish umlauts, Simplified Chinese, and emoji: `"Ääkköset 透视立方体挑战 🎨 — mixed English & 中文 bio!"` — verify it saves and renders cleanly without mojibake or layout breakage (`screenshot ugc-profile`).
   - Return to lobby and send multilingual Room Chat messages containing Finnish (`"Hyvää peliä ääkköset!"`), Chinese (`"透视立方体绘制测试：第一回合"`), and emoji; switch POV (`--as bob snapshot`) to verify `bob` receives and displays the exact Unicode text cleanly.
   - Check the Room Chat `0/500` character counter accuracy with multi-byte Chinese/emoji text.
5. Capture Docker logs (`dev-tools/ux-qa/qa capture-docker-logs --run <runId>`) and report all findings.

# CubeArena Bug Studio — UX-QA Suite (`dev-tools/ux-qa/`)

<!-- DOC_META: status=review version=2 -->

Local QA harness for `https://localhost:8443` combining an automated **three-pass** AI workflow (**Black-Box User Pass → White-Box Diagnosis Pass → Human Pass Triage Dashboard**) with **one-shortcut manual browser capture** via a local Chromium extension.

## Runtime & Heavy File Storage

The `dev-tools/ux-qa/qa` wrapper runs TypeScript directly via `bun` (falling back to `node`) and configures `PLAYWRIGHT_BROWSERS_PATH` and `NODE_PATH` automatically so Playwright and Chromium stay out of the repo and `/home` quota:

1. `$QA_GOINFRE_DIR` (if set)
2. `/goinfre/$USER/transcendence-ux-qa` (when `/goinfre/$USER` exists)
3. `${XDG_CACHE_HOME:-$HOME/.cache}/transcendence-ux-qa` (fallback)

Optional environment variables: `QA_BASE_URL` (default `https://localhost:8443`), `QA_DAEMON_PORT` (default `4176`), `QA_DASHBOARD_PORT` (default `4177`).

## Quick Start

```bash
# 1. Start the application stack
./start.sh

# 2. Start the Bug Studio dashboard (http://127.0.0.1:4177)
dev-tools/ux-qa/qa dashboard

# 3. Start an automated QA run
dev-tools/ux-qa/qa start --mission 01-multiplayer-settings

# 4. Drive browsers (one cheap agent + zero-token Playwright bots)
dev-tools/ux-qa/qa --as alice goto https://localhost:8443
dev-tools/ux-qa/qa --as alice snapshot
dev-tools/ux-qa/qa bot signup-join --player bob --room <ROOM_ID>

# 5. Capture backend/worker/frontend Docker logs for diagnosis
dev-tools/ux-qa/qa capture-docker-logs

# 6. Export queued AI-fixable findings or pending Human Decision tatr tasks
dev-tools/ux-qa/qa queue --route ai_fix
dev-tools/ux-qa/qa export-tatr

# 7. Clean up disposable qa-*@qa.local database records on demand
dev-tools/ux-qa/qa cleanup

# 8. Stop the background Playwright browser daemon
dev-tools/ux-qa/qa stop
```

## Manual Human QA Capture (Browser Extension)

Use the local Chromium extension in `dev-tools/ux-qa/extension/` to log visual or UX bugs directly while playing in your own browser:

1. Keep the dashboard running: `dev-tools/ux-qa/qa dashboard` (listens on `http://127.0.0.1:4177`).
2. Open `chrome://extensions` (or your Chromium-based browser's extensions page), enable **Developer mode**, click **Load unpacked**, and select `dev-tools/ux-qa/extension/`.
3. While testing CubeArena, press **`Ctrl+Shift+U`** (`Cmd+Shift+U` on macOS) or click the **CubeArena Bug Studio Capture** toolbar icon.

The extension captures the active tab, posts it to `POST /api/capture`, saves it under a daily run (`dev-tools/ux-qa/runs/manual-YYYY-MM-DD/`), and opens the standalone **Bug Studio Editor** tab where you can:

- Edit the finding title, severity (`critical`, `major`, `minor`, `cosmetic`), notes, steps to reproduce, expected behavior, and actual behavior.
- Add non-destructive spotlight overlays (Box, Circle, Arrow) with colors and labels.
- Click **Save & Close** to keep the finding, or **Cancel** to delete the draft finding and close the tab.

## Three-Pass Automated Workflow

1. **User Pass (Black-Box, fast/cheap model):** Run a subagent with one of `dev-tools/ux-qa/missions/01-*.md` through `19-*.md` (see `dev-tools/ux-qa/missions/subject-v19-checklist.md` for final evaluation coverage and `dev-tools/ux-qa/missions/cutting-edge-catalog.md`). It does not read `srcs/`, uses compact text `snapshot`s (plus `aria-snapshot` / `a11y-audit` / `vision` / `media` for accessibility runs and `device` / `touch-draw` / `mobile-audit` for phone runs) and zero-token bot teammates, and records findings on the affected screen via `dev-tools/ux-qa/qa finding ...`.
2. **Diagnosis Pass (White-Box, read-only):** Run a subagent with `dev-tools/ux-qa/missions/diagnosis-pass.md` targeting a `runId`. It inspects `srcs/`, `srcs/md/`, screenshots, and `docker-logs.txt`, enriches findings via `dev-tools/ux-qa/qa diagnose ...`, and places spotlight callouts via `dev-tools/ux-qa/qa annotate ...` without modifying `srcs/`.
3. **Human Pass (Bug Studio Dashboard):** Open `http://127.0.0.1:4177` to triage both automated runs and `manual-YYYY-MM-DD` captures in the **All Findings** cross-run view or per-run views:
   - Filter by route, diagnosis classification, owner, and tag; inspect per-run screenshots and Docker logs.
   - Edit clear-interior spotlight overlays (add, move, resize, recolor, label, toggle, or remove boxes, circles, and arrows).
   - Select and bulk-delete noise or duplicate findings.
   - Route each finding with notes and `tasks/tags` labels into:
     - **`AI-Fixable`** — prioritized (`high`, `normal`, `low`) in the cross-run AI Fix Queue (`dev-tools/ux-qa/qa queue --route ai_fix` or copy Markdown from the dashboard).
     - **`Human Decision`** — assigned to a teammate (`owner-*` from `tasks/tags`, priority `10–90`) with one-click **`Create tatr Task`** (or batch `dev-tools/ux-qa/qa export-tatr`; falls back to runnable scripts in `dev-tools/ux-qa/exports/` when `tatr` is not installed).
     - **`Decided Outside`** — closed with a resolution outcome (`Accepted as-is`, `Fixed elsewhere`, `Won't fix`, `Duplicate`, `Team decided`) and rationale.
     - **`Done`** — verified fixed.

## CLI Command Reference

Run `dev-tools/ux-qa/qa help` for the full flag list:

- **Zero-token deterministic audit (no LLM loop, no PNG reads):** `audit [--lighthouse] [--themes gta,default,dark] [--viewports desktop,iphone-14] [--save-run]` (runs `axe-core`, bounding-box overlap/mobile geometry, Viénot CVD math, security prompt check, and optional Lighthouse scores).
- **Session & browser actions (`--as alice|bob|charlie|dave`):** `start`, `stop`, `goto`, `snapshot`, `aria-snapshot`, `a11y-audit`, `axe-audit`, `vision` (`none|deuteranopia|protanopia|tritanopia|achromatopsia|blurredVision|reducedContrast`), `media` (`--reduced-motion`, `--forced-colors`, `--contrast`), `device` (`desktop|iphone-14|iphone-se|small-android|iphone-landscape|iphone-keyboard`), `touch-draw` (`cube-rough|scribble|dot|vertical-drag`), `mobile-audit`, `click`, `fill`, `select`, `press`, `draw` (`cube-rough|scribble|dot|outside|empty|<json>`), `offline`, `back`, `forward`, `cookies`, `reload`, `viewport`, `wait`, `upload`, `screenshot`, `logs`.
- **Zero-token bots (`bot <action>`):** `signup-join`, `ready`, `play` (`normal|empty|double-submit|chaos|disconnect`), `chat-spam`, `race-join`, `security-fuzz`, `subject-fuzz`, `leave`.
- **Findings, triage & maintenance:** `finding`, `diagnose`, `annotate`, `queue`, `export-tatr`, `capture-docker-logs`, `cleanup`, `dashboard [--port 4177]`.

## Shareable evidence

Run metadata stores synthetic account labels and emails, never passwords. Keep
any temporary password needed for a manual second-session check outside run
outputs. The daemon reports HTTP/console failures without hiding profile 401s.
Historical password fields have been removed from the current run metadata; this
does not erase Git history or revoke those old disposable accounts.
<!-- DOC_TODO: QA_LEGACY_ACCOUNTS — have the operator invalidate historical disposable QA accounts in each database where they were used before sharing evaluation access; changing evidence does not revoke credentials. -->

# CubeArena Bug Studio — AI UX Testing Suite (`.scratch/ux-qa/`)

Local QA harness for `https://localhost:8443` built around a **three-pass** workflow (**Black-Box User Pass → White-Box Diagnosis Pass → Human Pass Triage Dashboard**), optimized for minimal LLM token cost and near-zero `/home` disk usage.

## Where Heavy Files Live
Playwright and Chromium live in `/goinfre/$USER/transcendence-ux-qa/` (configured automatically by `./qa` via `PLAYWRIGHT_BROWSERS_PATH` and `NODE_PATH`).

## Quick Start

```bash
# 1. Start the application stack
./start.sh

# 2. Start a QA run
.scratch/ux-qa/qa start --mission 01-multiplayer-settings

# 3. Drive browsers (one cheap Flash agent + zero-token Playwright bots)
.scratch/ux-qa/qa --as alice goto https://localhost:8443
.scratch/ux-qa/qa --as alice snapshot
.scratch/ux-qa/qa bot signup-join --player bob --room <ROOM_ID>

# 4. Capture backend/worker/frontend Docker logs for diagnosis
.scratch/ux-qa/qa capture-docker-logs

# 5. Open the Bug Studio dashboard (http://127.0.0.1:4177)
.scratch/ux-qa/qa dashboard

# 6. Export queued AI-fixable findings or pending Human Decision tatr tasks
.scratch/ux-qa/qa queue --route ai_fix
.scratch/ux-qa/qa export-tatr

# 7. Clean up disposable qa-*@qa.local database records on demand
.scratch/ux-qa/qa cleanup

# 8. Stop background Playwright browser daemon
.scratch/ux-qa/qa stop
```

## Three-Pass Bug Studio Workflow
1. **User Pass (Black-Box, `flash` model):** Run a subagent with one of `missions/01-*.md` through `06-*.md` (see `missions/cutting-edge-catalog.md`). It never reads `srcs/`, uses compact text `snapshot`s + zero-token bot teammates, and files findings immediately on the affected screen via `./qa finding ...`.
2. **Diagnosis Pass (White-Box, read-only):** Run a subagent with `missions/diagnosis-pass.md` pointing at a `runId`. It inspects `srcs/`, `srcs/md/`, screenshots, and `docker-logs.txt`, enriches each finding via `./qa diagnose ...`, and places non-destructive spotlight callouts via `./qa annotate ...` without modifying `srcs/`.
3. **Human Pass (Bug Studio Dashboard):** Open `.scratch/ux-qa/qa dashboard` and triage across all runs in the **All Findings (Cross-Run)** view:
   - Edit clear-interior spotlight overlays (add/move/resize/remove/toggle boxes, circles, and arrows).
   - Route each finding with notes and `tasks/tags` labels into:
     - **`AI-Fixable`** — prioritized in the cross-run AI Fix Queue (`.scratch/ux-qa/qa queue --route ai_fix`).
     - **`Human Decision`** — assigned to a teammate (`owner-*` from `tasks/tags`) with one-click **`Create tatr Task`** (or batch `.scratch/ux-qa/qa export-tatr`; falls back to `.scratch/ux-qa/exports/` when `tatr` is not installed).
     - **`Decided Outside`** — closed with a recorded resolution outcome (`Accepted as-is`, `Fixed elsewhere`, `Won't fix`, `Duplicate`, `Team decided`) and rationale.
     - **`Done`** — verified fixed.

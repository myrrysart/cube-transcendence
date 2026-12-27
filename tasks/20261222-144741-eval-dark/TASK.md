# Fix Dark theme primary purple contrast to meet WCAG AA

- STATUS: CLOSED
- PRIORITY: 30
- TAGS: kind-fix

## Goal

Adjust the Dark theme primary purple (`--primary: #8b5cf6`) so `.app-brand-accent` and `.primary` button text meet WCAG AA `>= 4.5:1` contrast.

## Evidence / Context

- **QA Audit:** `audit-20261222T143035` (`totalAxeViolationGroups: 6` — all `color-contrast` in Dark theme across `lobby`, `round`, and `results` on both `desktop` and `iphone-14`).
- **Observed Ratios:** `.app-brand-accent` `#8b5cf6` on `#1b1e26` = `3.93:1`; `.primary` `#ffffff` on `#8b5cf6` = `4.23:1`.
- **Code Pointer:** `srcs/frontend/src/theme/themes.css:49`.

## Acceptance Criteria

- Re-running `dev-tools/ux-qa/qa audit --themes gta,default,dark --viewports desktop,iphone-14` reports `totalAxeViolationGroups: 0` across all 3 themes.
- Dark theme keeps its purple visual identity with legible accent text and primary buttons.

## Update — 2026-12-27 (`audit-20261227T114717`)

PR #10 (`--primary: #b7a0ff`, `--primary-foreground: #181122`) reduced axe violations from `6` → **`2`**, fixing `.primary` buttons and `.app-brand-accent`, **but regressed** `.multiplayer-action-card button, .multiplayer-room-actions button` (`Not ready`, `Start round`) in `srcs/frontend/src/index.css:641-648` because line 648 hardcodes `color: white;` on `background: var(--primary)` (**`2.21:1`** contrast!). Fix: change `color: white;` at `srcs/frontend/src/index.css:648` to `color: var(--primary-foreground);` and re-run `qa audit`.

## Closure Note — 2026-12-27

Fixed `srcs/frontend/src/index.css:648` (`color: white;` → `color: var(--primary-foreground);`), added an assertion in `srcs/frontend/test/evaluation.test.mjs`, rebuilt with `./start.sh`, and verified:
- Frontend `npm test`: **6/6 passed**.
- `qa audit --lighthouse --themes gta,default,dark --viewports desktop,iphone-14 --save-run` (`audit-20261227T122830`): **`totalAxeViolationGroups: 0`** across all 22 screens, Lighthouse `/` **97 / 100 / 100 / 100**, `/privacy` and `/terms` **100 / 100 / 100 / 100**.
- `qa cleanup`: `remaining_qa_users: 0`.

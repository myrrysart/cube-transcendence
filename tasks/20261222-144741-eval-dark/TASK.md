# Fix Dark theme primary purple contrast to meet WCAG AA

- STATUS: OPEN
- PRIORITY: 30
- TAGS: ready,kind-fix

## Goal

Adjust the Dark theme primary purple (`--primary: #8b5cf6`) so `.app-brand-accent` and `.primary` button text meet WCAG AA `>= 4.5:1` contrast.

## Evidence / Context

- **QA Audit:** `audit-20261222T143035` (`totalAxeViolationGroups: 6` — all `color-contrast` in Dark theme across `lobby`, `round`, and `results` on both `desktop` and `iphone-14`).
- **Observed Ratios:** `.app-brand-accent` `#8b5cf6` on `#1b1e26` = `3.93:1`; `.primary` `#ffffff` on `#8b5cf6` = `4.23:1`.
- **Code Pointer:** `srcs/frontend/src/theme/themes.css:49`.

## Acceptance Criteria

- Re-running `dev-tools/ux-qa/qa audit --themes gta,default,dark --viewports desktop,iphone-14` reports `totalAxeViolationGroups: 0` across all 3 themes.
- Dark theme keeps its purple visual identity with legible accent text and primary buttons.

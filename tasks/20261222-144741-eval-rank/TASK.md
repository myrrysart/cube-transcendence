# Use server-authoritative result.rank in RoundBoard results

- STATUS: CLOSED
- PRIORITY: 20
- TAGS: kind-fix

## Goal

Render the server-authoritative `result.rank` directly on the multiplayer Results screen instead of recomputing ranks client-side from rounded scores.

## Evidence / Context

- **QA Finding:** `20261222-163139/F-001` (`contract_violation` / `high`, Mission 17).
- **Contract:** `srcs/md/game-engine-api.md` (engine ranks by unrounded `score`, then lower `elapsedMs`; server is authoritative).
- **Code Pointers:** `srcs/frontend/src/RoundBoard.tsx:113-116`, `srcs/frontend/src/RoundBoard.tsx:144`, `srcs/frontend/src/RoundBoard.tsx:168`.
- **Root Cause:** `RoundBoard.tsx` computes `displayRanks` using `Math.round(result.score) === Math.round(all[index - 1].score)`. In Mission 17, players submitting at different times all tied at `#2 (0%)` (and `#1` in `first_submission`). In Mission 18, `alice` (raw score `0.09`, rank `1`, counted as a win in profile stats) appeared tied `#1 (0%)` with timed-out `bob` (`0`, rank `2`).

## Acceptance Criteria

- Remove the client-side `displayRanks` override in `RoundBoard.tsx` and render `result.rank` from `finished.result.players`.
- Displayed ranks match profile win tracking and `elapsedMs` tie-breaking in a multi-player round.
- Optionally show decimal precision when non-zero scores round to `0%` so players can see why they outranked another player.

## Closure Note

Fixed in PR #10 (`91de4e2` / `6b85ff1`): `RoundBoard.tsx` renders `player.rank` / `result.rank` directly with `Number(result.score.toFixed(2))` and updated tie-break copy across `en`, `fi`, and `zh-CN`. Verified on 2026-12-27: all 3 ranking regression tests in `srcs/frontend/test/evaluation.test.mjs` passed (`5/5` total).

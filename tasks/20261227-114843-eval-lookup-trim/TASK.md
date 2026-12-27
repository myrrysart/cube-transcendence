# Allow leading or trailing whitespace in Find player by ID UUID input

- STATUS: CLOSED
- PRIORITY: 60
- TAGS: kind-fix

## Goal

Allow pasting a Player UUID with leading or trailing whitespace into the **Find player by ID** input without triggering native HTML pattern rejection.

## Evidence / Context

- **Code Pointer:** `srcs/frontend/src/PlayerProfile.tsx:161-164`.
- The form's `onSubmit` calls `onOpen(lookupId.trim())`, but the input's `pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"` rejects surrounding whitespace before `onSubmit` runs.

## Acceptance Criteria

- Wrap the `pattern` with `\s*...\s*` (or trim whitespace on input/paste) so valid pasted UUIDs with spaces open the profile cleanly.
- Invalid non-UUID input is still rejected.

## Closure Note — 2026-12-27

Updated the **Find player by ID** `<input>` `pattern` in `srcs/frontend/src/PlayerProfile.tsx:162` to wrap the UUID pattern with `\s*...\s*` so pasted UUIDs with leading/trailing whitespace pass HTML5 validation before `lookupId.trim()` runs. Added a regression test in `srcs/frontend/test/evaluation.test.mjs` verifying plain UUIDs, whitespace-padded UUIDs, and rejection of non-UUIDs (`v` flag matching HTML5 pattern semantics). Rebuilt with `./start.sh` and verified **6/6** frontend tests pass.

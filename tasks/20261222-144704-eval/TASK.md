# Eliminate cold-load 401 console error on GET /api/profile

- STATUS: OPEN
- PRIORITY: 10
- TAGS: ready,kind-fix

## Goal

Eliminate the HTTP `401` browser console error triggered on cold unauthenticated loads of `/` so Chrome and Lighthouse report zero console errors/warnings (ft_transcendence III.2).

## Evidence / Context

- **QA Audit / Finding:** `audit-20261222T143035` (Lighthouse `errors-in-console: score 0`, Best Practices `96` on `/`), `20261222-164504/F-001` (`bug` / `high`).
- **Code Pointers:** `srcs/frontend/src/Multiplayer.tsx:308-323`, `srcs/backend/src/profile-http.ts:12-15`, `dev-tools/ux-qa/daemon.ts:168-190`.
- **Root Cause:** `Multiplayer.tsx` calls `GET /api/profile` on mount before knowing if a session exists, returning `401`. `dev-tools/ux-qa/daemon.ts` suppresses that `401` in `qa logs`, while Lighthouse catches it.

## Acceptance Criteria

- Cold unauthenticated load of `https://localhost:8443/` produces zero browser console errors/warnings in Chrome.
- Lighthouse `errors-in-console` passes on `/` (Best Practices `100`).
- Remove the `GET /api/profile` `401` suppression workaround in `dev-tools/ux-qa/daemon.ts:168-190` once fixed, and keep protected profile/player routes returning `401` when unauthenticated.

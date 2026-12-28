# Landing page provides no explanation of what CubeArena is, how to play, or why to sign up (20261223-134026/F-001)

- STATUS: CLOSED
- PRIORITY: 60
- TAGS: ready,owner-jyry,onboarding,kind-docs

## Decision Context (Human Pass)

Small redesign of the front-page.

## QA Evidence

- **QA Run / Finding:** `20261221-134026/F-001` (mission `09-usability-ftue-and-heuristics`)
- **Observed:** Visitor only sees a generic 'Welcome Back' / 'SYSTEM AUTHENTICATION' sign-in wall with 'ENTER THE ARENA' and 'YOUR ARENA AWAITS'—no game description, screenshot/preview, rules, or reason to register.
- **Expected:** Landing page clearly communicates what CubeArena is (a drawing/geometry duel game), how rounds work, and why a visitor should create an account (value proposition / preview / rules summary).
- **Repro Steps:** 1. Open https://localhost:8443 as a fresh unauthenticated visitor.
- **Screenshots:** `.scratch/ux-qa/runs/20261221-134026/screenshots/001-alice-ftue-landing.png`

## Diagnosis Pass

- **Classification / Severity:** `ux_friction` / `medium`
- **Contract:** `srcs/md/project_overview.md`
- **Code Pointers:** `srcs/frontend/src/Multiplayer.tsx:45-233`, `srcs/frontend/src/Multiplayer.tsx:271`, `srcs/frontend/src/ModeNavigation.tsx:49-83`, `srcs/frontend/src/language/LanguageContext.tsx:153-172`
- **Root Cause:** LoginScreen renders only brand emblem and generic authentication copy (systemAuthentication, welcomeBack, signinDescription, arenaAwaits) with no explanation of CubeArena's perspective-drawing gameplay or rules. ModeNavigation.tsx also declares the modes array (Solo practice, Creator studio, Protocol inspector) without rendering it, so visitors cannot preview solo practice either. Note: unauthenticated mount triggers GET /api/profile (401) in events.jsonl.
- **Suggested Direction:** Replace signinDescription/signupDescription (or add one short line under login-tagline) with a concise 1-2 sentence explanation of drawing missing cube edges from a reference face in 1-4 player timed rounds. Avoid adding a full marketing landing page.

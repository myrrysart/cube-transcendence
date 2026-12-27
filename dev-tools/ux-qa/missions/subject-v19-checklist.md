# ft_transcendence v19.0 — Final Subject & UX-QA Checklist

<!-- DOC_META: status=review version=2 -->

Master checklist mapping every mandatory requirement and candidate module from **ft_transcendence Surprise v19.0** to `dev-tools/ux-qa` missions, automated audits, backend tests, and remaining manual evaluation tasks.

---

## 1. Mandatory Requirements Matrix (Chapters II, III, VI, VII)

| Requirement | Verification Tool / Mission | Current Status |
| --- | --- | --- |
| Frontend + Backend + Database (with Tailwind CSS) | Repo review + `./start.sh` + Missions `16`–`19` | Covered by QA |
| Single-command container startup | `./start.sh` (`docker compose --env-file .env -f setup/compose.yaml up --build --wait --wait-timeout 180 -d`) | Covered by QA (verify on clean clone before eval) |
| Chrome compatibility + **zero console errors/warnings** | Mission `16` + `qa audit --lighthouse` | **Recheck in Chrome** — startup now calls anonymous-safe `GET /api/auth/session`, and the QA daemon no longer hides profile 401s. Fresh browser/Lighthouse verification remains pending, including prior `label-content-name-mismatch`. |
| HTTPS / WSS everywhere + trusted local CA | Mission `16` + `curl --cacert setup/local-ca.crt https://localhost:8443/api/ready` | **Manual Eval Step** — trust `setup/local-ca.crt` on every evaluation computer |
| `.env` ignored, `.env.example` committed, no secrets | `git ls-files .env`, `.gitignore`, `.env.example` | OK (`.env` not tracked) |
| Secure email/password auth (salted scrypt, HttpOnly/Secure/SameSite=Strict cookie) | Mission `05`, `16` + `srcs/backend/test/auth.test.ts` | Covered by QA |
| Dual frontend + backend validation, SQLi/XSS rejection | Mission `05`, `16` + `qa bot subject-fuzz` | Covered by QA |
| Multi-user simultaneous support & race safety | Mission `02`, `17`, `19` + `multiplayer.integration.ts` | Covered by QA |
| Privacy Policy & Terms of Service (reachable, meaningful, non-placeholder) | Mission `16` + `docs/privacy-policy.md`, `docs/terms-of-service.md` | **Action Needed** — operator/human review of dates, retention schedule, contact mailbox, and wording against mutual friend-request flow |
| Root `README.md` (italic header + all 10 required sections) | Manual repo review + `bash dev-tools/doc-check.sh --todos` | **Action Needed** — replace placeholder team roster, process, feature owners, module plan, and individual contributions (`README_TEAM`, `README_PROJECT_PROCESS`, `README_MODULES`, etc.) |
| Team size (4–5 members), roles, Git history & viva readiness | `git shortlog -sn --all` + `README.md` | **Action Needed** — confirm roster/eligibility and attribute all commits cleanly (note duplicate author spellings in `git shortlog` and stray `git stash` entry) |
| Repository hygiene & contract harness | `bash dev-tools/doc-check.sh` | Empty metadata-only draft stubs removed. A clean committed branch has no `.test.swp` failure. Record reviewed file revisions before commit. Current metadata is sanitized and new run metadata omits passwords. Invalidate historical disposable QA accounts before sharing access; old Git history still exists. |

---

## 2. Module Point Budget Matrix (Chapter IV)

Minimum required: **14 validated points**. Only claim modules you can fully demonstrate during evaluation.

| Category | Module | Pts | Verification | Status / Notes |
| --- | --- | ---: | --- | --- |
| Web | Major: Frontend + backend frameworks (React + NestJS) | 2 | Code + Mission `16` | Implemented (do not double-count minor framework modules) |
| Web | Minor: ORM (Prisma + PostgreSQL) | 1 | `schema.prisma` + Mission `19` | Implemented |
| Web | Major: Real-time features (WebSockets) | 2 | Mission `04`, `19` | Implemented — rehearse disconnect/reconnect & worker pause |
| Web | Major: User interaction (basic chat + profiles + friends) | 2 | Mission `03`, `18` | Implemented — **check overlap with Standard User Management** |
| User Mgmt | Major: Standard user management (profile edit + avatar/default + friends/online + profile page) | 2 | Mission `03`, `18` | Implemented — **confirm with evaluator no duplicate-claim penalty** |
| Gaming | Major: Complete web-based game | 2 | Mission `01`, `06`, `17` | Implemented |
| Gaming | Major: Remote players (2 separate computers) | 2 | Mission `19` + physical 2-PC LAN | **Manual Eval Step** — verify on two separate machines over LAN |
| Gaming | Major: Multiplayer 3+ players | 2 | Mission `02`, `17` | Implemented — verify 4-player simultaneous round live |
| A11y / i18n | Minor: Multiple languages (`en`, `fi`, `zh-CN`) | 1 | Mission `07`, `08`, `15` | Translated UI and legal bodies — native-speaker review and browser audit for leftover strings/truncation remain required |
| Gaming | Minor: Game customization (style, projection, timer, close rule, 3 themes + defaults) | 1 | Mission `04`, `17` | Implemented |
| **Subtotal** | **Core implemented candidate modules** | **17** | | *(15 if overlap removes 2 pts — still >= 14)* |
| A11y / i18n | Major: Complete accessibility compliance (WCAG 2.1 AA) | +2 | `qa audit` + Mission `11`–`13` | Optional / Discuss — confirm whether pointer-only canvas meets evaluator expectations (potential total: **19**) |
| User Mgmt | Minor: Game statistics and match history | 0 | Mission `18` | **Do NOT claim as-is** — currently only 4 aggregate stats (`gamesPlayed`, `wins`, `averageScore`, `bestScore`); missing match history list, achievements/progression, and leaderboard |

---

## 3. Recommended Final Execution Order

1. **Zero-token deterministic baseline:**
   ```bash
   dev-tools/ux-qa/qa audit --lighthouse --themes gta,default,dark --viewports desktop,iphone-14 --save-run
   ```
2. **Backend unit & integration tests (against running Docker stack):**
   ```bash
   docker compose --env-file .env -f setup/compose.yaml run --rm --no-deps -e NODE_ENV=test api sh -c 'node --test dist/backend/test/*.test.js dist/backend/test/*.integration.js'
   ```
3. **Subject-gate UX-QA missions (Black-Box User Pass):**
   - `16-subject-mandatory-gate` (run login rate-limit burst **last**)
   - `17-subject-game-multiplayer-and-customization`
   - `18-subject-user-management-and-interaction`
   - `19-subject-realtime-and-persistence` (plus operator worker pause/restart commands)
4. **Module-specific UX-QA sweeps (as needed after UI fixes):**
   - i18n: `07-i18n-completeness-and-switching`, `08-i18n-layout-expansion-and-cjk`
   - A11y / Mobile: `11`–`15`
   - Chaos / Security / FTUE: `01`–`06`, `09`–`10`
5. **Diagnosis & Human Triage Pass:**
   - Run `dev-tools/ux-qa/missions/diagnosis-pass.md` on each new `runId`.
   - Open `dev-tools/ux-qa/qa dashboard` (`http://127.0.0.1:4177`) to inspect screenshots and route findings.
6. **Manual Pre-Submission Sign-Off:**
   - Fix confirmed blockers (starting with cold-load `GET /api/profile` 401 console error and Lighthouse `label-content-name-mismatch`).
   - Complete `README.md`, `docs/privacy-policy.md`, and `docs/terms-of-service.md` human checks.
   - Clean untracked `.test.swp`, review empty `docs/*.md` stubs, run `bash dev-tools/doc-check.sh --todos`.
   - Rehearse clean clone → `.env` → `./start.sh` → local CA trust → 3-player game on separate LAN machines.
   - Clean disposable QA database records with `dev-tools/ux-qa/qa cleanup`.

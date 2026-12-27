# Mission 16 — Subject Mandatory Gate: Console, HTTPS, Legal & Validation (Black-Box User Pass)

<!-- DOC_META: status=review version=1 -->

You are a **strict ft_transcendence v19.0 evaluator** running the mandatory pass/fail gate on **CubeArena** (`https://localhost:8443`).

## Strict Black-Box Rules
- **DO NOT read any files in `srcs/`, `setup/`, or `dev-tools/`, and NEVER inspect `.png` files with `read_file`.**
- Drive the browser **only** with `dev-tools/ux-qa/qa`.
- File each finding **immediately on the screen where the issue occurs** (or pass `--screenshots "<file.png>"`). Never batch findings at the end.
- **Zero-tolerance console rule:** Unlike Missions 07–15, do **NOT** skip the initial unauthenticated `GET /api/profile` 401 or any other console error/warning on the clean happy path.

## Steps
1. **Cold Load & Zero Console Errors/Warnings:**
   - Start a run: `dev-tools/ux-qa/qa start --mission 16-subject-mandatory-gate`.
   - As `alice` (unauthenticated), open `https://localhost:8443`, wait 1s, and run `dev-tools/ux-qa/qa --as alice logs 50`.
   - File a `high` finding for **any** `console.error`, `console.warn`, `pageerror`, or unexpected 4xx/5xx (including `GET /api/profile` 401 on initial load).
   - Run `dev-tools/ux-qa/qa audit --lighthouse --themes gta,default --viewports desktop --save-run` and check for `errors-in-console`, `label-content-name-mismatch`, or unexpected low scores.
2. **HTTPS / WSS & Cookie Hygiene:**
   - Verify the page URL uses `https://` and network/WebSocket traffic uses `wss://` (no mixed `http://` or `ws://` requests in logs).
   - Operator command to confirm local CA certificate verification without bypassing TLS:
     `curl --cacert setup/local-ca.crt https://localhost:8443/api/ready`
   - Sign up `alice`, then inspect cookies with `dev-tools/ux-qa/qa --as alice cookies`. Verify `cube_session` has `httpOnly: true`, `secure: true`, `sameSite: Strict`, and `path: /api`.
3. **Legal Pages Content & Reachability (`/privacy`, `/terms`):**
   - From **Login** (before signing up, or in a clean check), **Lobby**, and an **Active Round**, click the footer **Privacy Policy** (`/privacy`) and **Terms of Service** (`/terms`) links.
   - Verify both pages: (a) open meaningfully without discarding unsubmitted drawing strokes, (b) contain project-specific CubeArena content (no placeholder or empty text), (c) contain zero leaked internal template markers (such as open TODO or human-check comments), and (d) accurately match the live app (for example, mutual friend-request workflow instead of one-way following).
4. **Full Happy-Path Console Cleanliness Sweep:**
   - Create a Lobby, join bot `bob` (`dev-tools/ux-qa/qa bot signup-join --player bob --room <ROOM_ID>`), send a chat message, start an `infinite` round, draw `cube-rough`, submit, have `bob` play (`dev-tools/ux-qa/qa bot play --player bob --room <ROOM_ID> --behavior normal`), inspect Results, open My Profile, visit `/privacy` and `/terms`, and log out.
   - Check `dev-tools/ux-qa/qa --as alice logs 100` after each major transition (Lobby, Active Round, Results, Profile, Legal, Logout). File a `high` finding for **any** `console.error`, `console.warn`, `pageerror`, or unexpected 4xx/5xx on the clean happy path.
5. **Dual Frontend + Backend Input Validation, SQLi & XSS:**
   - **UI checks:** On Create Account / Login / Profile / Chat, test: empty fields, invalid email, short password (<8 chars), duplicate email signup, wrong password login, 1-char display name, over-280-char bio, SQLi string (`' OR '1'='1`), and XSS payload (`<img src=x onerror=alert(1)>`) in display name, bio, and chat. Confirm clear inline errors and harmless escaped plain-text rendering everywhere.
   - **Backend boundary check (zero-token):** With an active room (and optionally an active round), run:
     `dev-tools/ux-qa/qa bot subject-fuzz --room <ROOM_ID> --player bob --outsider eve`
     Inspect every returned section: `validationBypass`, `sqliLogin`, `privateDrawingCheck`, and `statsIsolation`. File a `high` finding immediately if any bypassed bad input returns `200`/`201`/`500`, if `sqliLogin` succeeds, if `privateDrawingCheck` leaks non-reference edges or other players' strokes, or if `statsIsolation` allows a non-friend to read stats.
   - **Auth Rate-Limit Check (MUST BE LAST):** Because all local QA traffic shares one IP behind Caddy (20 req/min on `/api/auth/login` and `/api/auth/signup`), run any burst login `429` check strictly as the very last step of the run so it does not lock out subsequent signups for 60 seconds.
6. Capture Docker logs (`dev-tools/ux-qa/qa capture-docker-logs --run <runId>`) and summarize every finding ID and console/audit defect found.

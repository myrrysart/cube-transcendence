# Cutting-Edge Real-World AI UX Test Catalog (Omarchy / Oligarchy Style)

<!-- DOC_META: status=review version=1 -->

Curated real-world test suites combining **ThePrimeagen's Omarchy/Oligarchy Agentic QA loop** (black-box User Pass → fault injection → white-box Diagnosis Pass → human triage dashboard → deterministic regression promotion) with modern **multiplayer chaos engineering**, **OWASP Web/WebSocket security**, **WCAG 2.2 accessibility**, and **browser state resilience** — adapted specifically for **CubeArena (`https://localhost:8443`)** at minimal token cost.

---

## Core Design Pattern (Cheap & High-Signal)

| Layer | Cost | What It Catches |
|---|---|---|
| **0. Zero-Token Playwright Chaos Bots (`bots.ts`)** | `0 tokens` | Exact concurrency races, rate limits, malformed payloads, 4-player caps, reconnect storms |
| **1. Black-Box User Pass (`flash` model, compact DOM snapshots)** | Very low | Real UX confusion, broken flows, dead buttons, copy/label bugs, visual/layout glitches, unexpected errors |
| **2. White-Box Diagnosis Pass (batched, read-only)** | Low (1 pass/run) | Root cause (`file:line`), `srcs/md/` contract violations, Docker `api`/`worker` log correlation, false-positive filtering |
| **3. Regression Promotion (human-approved)** | `0 tokens` ongoing | Confirmed high-severity bugs graduate into `srcs/backend/test/*.integration.ts` or deterministic Playwright smoke scripts |

---

## Category 1 — Synthetic User Personas (Omarchy-Style Behavioral Matrix)

Instead of testing only "ideal users", run the Black-Box User Pass under distinct real-world personas:

1. **The Impatient / Rage-Clicker**
   - Double/triple-clicks `Create Lobby`, `Ready`, `Start round`, `Submit final drawing`, `Send`, `Accept` before HTTP replies return.
   - Checks for duplicate rooms, duplicate submissions, duplicate chat messages, stuck disabled buttons, or unhandled `409` alerts.
2. **The First-Time Confused User**
   - Refuses to guess; reports every unexplained icon, raw internal key (like `x:0:0`), unclear disabled button (why is `Start round` disabled?), or ambiguous result label.
3. **The Flaky-WiFi / Tab-Juggler**
   - Refreshes mid-countdown, mid-drawing, mid-scoring, and on the results screen; switches tabs / navigates to Profile and back to Game; opens two tabs of the same account simultaneously.
4. **The Keyboard-Only / Accessibility User**
   - Unplugs the mouse (`Tab`, `Shift+Tab`, `Enter`, `Space`, `Escape` only) across Auth, Lobby, Room Settings, Chat, Results highlight cards, Profile, and Legal pages.
5. **The Adversarial Troll / Fuzzer**
   - Injects XSS payloads, SQLi strings, RTL/Unicode/zero-width/emoji bombs, max-length strings, negative/NaN/out-of-bounds drawing points, invalid UUIDs, oversized/corrupt/SVG/animated-WebP avatars.

---

## Category 2 — Multiplayer Concurrency & Race Conditions

- [ ] **Room Capacity Stampede (4-player ceiling):** 5+ users race `POST /rooms/:id/join` simultaneously → exactly 4 succeed, 5th gets clean `409` and UI message.
- [ ] **Start-Round Double-Click & Host Race:** Host fires simultaneous `Start round` requests while another member toggles `Ready -> Not Ready` or leaves the room.
- [ ] **Host Leave / Disconnect Mid-Lobby & Mid-Round:** Host leaves before start (ownership transfers cleanly, new host immediately gets Settings + Start controls) and leaves mid-round (round still finishes and scores cleanly for remaining players).
- [ ] **First-Submission Photo Finish:** Two players submit within ~10ms of each other in `first_submission` mode → exactly one wins the race, second gets `409`, single official result published, no duplicate `RoundResult`.
- [ ] **Timer-Edge Submission Race:** Client auto-submit fires right as `endsAt` elapses; verify no stuck `"Waiting for scoring…"` state and no unhandled error toast overwriting the final score screen.
- [ ] **Multi-Round Rematch Loop (3+ consecutive rounds):** Switching settings between rounds (`15s/last` → `infinite/first` → `30s/last`) with the same 2–4 players; check for leaked canvas strokes, stale scores, or stale `ready` badges.
- [ ] **Mid-Round Join Rejection:** Outsider tries joining via Room ID or accepting an old Room Invitation while a round is actively in progress → rejected cleanly with an understandable message.

---

## Category 3 — Network Chaos, Latency Skew & WebSocket Resilience

*(Can be driven via Playwright CDP `Network.emulateNetworkConditions` / `context.setOffline(true)` in `daemon.ts`)*

- [ ] **Asymmetric Latency Skew:** Player A at 0ms, Player B throttled to 3G/800ms latency during a 15s round → verify server clock authority, countdown sync, and auto-submit timing.
- [ ] **Mid-Round Offline Drop & Recovery:** `context.setOffline(true)` for 4s while drawing, then `setOffline(false)` → verify `"Reconnecting…"` indicator appears, chat input disables while offline (retaining draft per `srcs/md/room-chat.md`), unsubmitted strokes remain intact, and submission succeeds upon reconnect.
- [ ] **WS Close & Session Revocation (`1008`):** User logs out in Tab B while Tab A is in an active room → Tab A's WebSocket closes with `1008` and shows a clear session-ended recovery state (no infinite reconnect spin).
- [ ] **Worker Delay / Backpressure Simulation:** Pause `worker` container briefly during round close (`docker compose pause worker`), verify UI shows clean `"Waiting for scoring…"`, unpause worker, verify results arrive automatically over WSS without reload.
- [ ] **API Container Restart Recovery:** `docker compose restart api` mid-lobby / after round completion → clients reconnect automatically and recover room state, chat history (latest 50), and persisted round results.

---

## Category 4 — OWASP Security, Authorization & Abuse Boundaries

- [ ] **Cross-Site WebSocket Hijacking (CSWSH):** Attempt WS upgrade to `/api/events?roomId=...` with forged `Origin: https://evil.example` → rejected (`403`).
- [ ] **IDOR / Broken Object-Level Authorization (BOLA):** Non-member tries `GET /rooms/:id`, `POST /rooms/:id/messages`, `POST /rooms/:id/settings`, `POST /rooms/:id/start`, `GET /rounds/:id`, `POST /rounds/:id/submission`, `GET /rounds/:id/result` → all denied (`403`/`404`).
- [ ] **Host Privilege Escalation:** Non-host attempts `POST /rooms/:id/settings` or `POST /rooms/:id/start` → `403`.
- [ ] **Privacy / Sensitive Data Leakage:** Inspect `GET /api/players/:id`, room snapshots, `RoundPrompt`, and DOM of another user's profile → zero email addresses, password hashes, session tokens, or hidden/target cube edges leaked during active play!
- [ ] **XSS & Safe Rendering:** Inject `<script>alert(1)</script>`, `<img src=x onerror=alert(1)>`, `javascript:alert(1)` in Display Name, Bio, and Room Chat → verify escaped plain text everywhere.
- [ ] **Avatar Upload Fuzzing (`srcs/md/player-profiles.md`):** Upload SVG with `<script>`, >256 KiB PNG, >4MP decompression bomb, animated WebP, corrupt `.jpg` renamed from text file → all rejected cleanly at boundary with helpful UI error.
- [ ] **Auth & Chat Rate Limiting:** Burst login attempts (verify `429`), burst room chat messages >1/sec/sender (verify `429` without blocking other room members).
- [ ] **Cookie & Transport Hygiene:** Verify `cube_session` has `HttpOnly`, `SameSite=Strict`, `Secure` over `https://localhost:8443`, and logout invalidates old cookie immediately.

---

## Category 5 — Canvas, Drawing & Game-Engine UX Edge Cases

- [ ] **Boundary Stroke Geometry:** Empty drawing (0 strokes), single tap (1-point dot stroke), dragging pointer *outside* the SVG canvas and releasing outside (`setPointerCapture` check), ultra-fast zigzag strokes, clearing drawing and redrawing.
- [ ] **Stroke / Point Ceiling UX:** Approaching 256 strokes or 16,384 points — verify graceful handling without crashing the browser tab.
- [ ] **Theme Contrast & Readability Matrix:** Run visual screenshot sweep across **all 3 themes** (`Vice City`, `Default`, `Dark`) on Login, Lobby, Active Canvas, Results Comparison SVG, Profile, and Legal pages — check contrast, legibility, and color collisions (like target guides vs. player colors).
- [ ] **Responsive Breakpoint Sweep:** Test `390x844` (mobile), `768x1024` (tablet), `1280x840` (laptop), and `1920x1080` (desktop) for clipped buttons, horizontal scrollbars, off-screen chat panels, or squished square canvases.
- [ ] **Multi-Tab Same-Account Behavior:** Open two tabs logged into the same account in the same room; submit in Tab 1 and verify Tab 2 reflects accepted state or handles `duplicate` cleanly without error flashes.

---

## Category 6 — Web Accessibility (`a11y`, WCAG 2.2 / WAI-ARIA) & Polish Checks

- [ ] **Screen Reader, Landmarks & ARIA Tree (`aria-snapshot` + `a11y-audit`):** Valid `<html lang>` updating on `en`/`fi`/`zh-CN` switch, landmarks (`header`/`nav`/`main`/`footer`/skip link), single `<h1>` & no skipped heading levels, zero duplicate IDs, form `<label>` bindings, icon-only button accessible names (`Show password`), and no nested interactive elements (e.g. `role="button"` inside `svg[role="img"]`).
- [ ] **ARIA Live Regions & Announcements:** Error banners use `role="alert"` without duplicates, form inputs reference errors via `aria-describedby`/`aria-invalid`, timers expose accurate `aria-label` (including infinite mode) without spamming assistive tech, and chat/connection status announce appropriately.
- [ ] **Color Vision Deficiency (CVD) & Non-Color Cues (`vision`):** Inspect Lobby, Active Round canvas, Timer states, and Results feedback/comparison SVG under `deuteranopia`, `protanopia`, `tritanopia`, and `achromatopsia` (grayscale) — verify status cues, on-target/off-target feedback, and multi-player colors do not rely on hue alone (WCAG 1.4.1).
- [ ] **Contrast & Low-Vision Blur (`blurredVision` / `reducedContrast`):** Check subtitles, placeholders, borders, links, and disabled states across `Vice City`, `Dark`, and `Default` themes.
- [ ] **Keyboard-Only End-to-End Operability & Focus Management:** Full `Tab`/`Shift+Tab`/`Enter`/`Space`/`Escape`/Arrow traversal without mouse across Login → Lobby → Settings → Chat → Active Round → Results highlights → Profile → Legal; logical tab order, visible focus indicators (`outline`/`boxShadow`), zero keyboard traps, `Escape` closes menus with focus restoration, and clear notice/handling for pointer-only canvas.
- [ ] **Reduced Motion & Forced Colors (`media`):** Verify decorative animations respect `prefers-reduced-motion: reduce` (WCAG 2.3.3), and SVG strokes, buttons, and borders stay visible under `forced-colors: active` (Windows High Contrast).
- [ ] **Low-Vision Reflow & Minimum Target Size:** Zero horizontal overflow at `640x420` (~200% zoom) and `320x568` (WCAG 1.4.10), and interactive controls meet `>= 24x24px` (WCAG 2.5.8).
- [ ] **Browser Navigation (`Back` / `Forward` / Deep Links):** Visit `/privacy`, `/terms`, unknown 404 route `/does-not-exist`, hit browser Back/Forward → no white screen, no stuck state.
- [ ] **Zero Silent Console/Network Noise:** Track uncaught `pageerror`, React hydration/key warnings, failed assets (404 favicons/avatars), and unexpected 5xx responses across every run.

---

## Category 7 — Internationalization (i18n) & Localization (L10n) (`en` / `fi` / `zh-CN`)

- [ ] **Pre-Auth & Post-Logout Language Switching:** Language selector is accessible before signup/login, persists in `localStorage` across reload/logout, and updates `<html lang>`.
- [ ] **Translation Completeness & Key Leakage:** Zero leftover English strings or raw translation keys across Lobby, Room Settings, Active Round, Room Chat, Results, Profile, Notifications, and Legal pages in `fi` and `zh-CN`.
- [ ] **Error-Message Localization:** Client/server errors (invalid Room ID, `not_found`, `full`, `closed`, `429` rate limit, offline send, avatar errors) surface localized human-readable messages instead of raw English or backend enum codes.
- [ ] **Finnish 30–50% Text Expansion Sweep:** Buttons, 4 Room Settings dropdowns, circular SVG countdown ring labels, chat controls, and results cards stay unclipped across `1280x840`, `768x1024`, and `390x844`.
- [ ] **Simplified Chinese (CJK) Typography & Fallback:** No missing glyphs/tofu (`□`), legible display-font fallback and comfortable line-height across `Vice City`, `Dark`, and `Default` themes.
- [ ] **Multilingual UGC & UTF-16 Counters:** Finnish umlauts (`äöåÄÖÅ`), Simplified Chinese, emoji, and mixed scripts survive Display Name, Bio (`280`), and Room Chat (`500` UTF-16 units) with accurate counters and cross-player rendering.

---

## Category 8 — First-Time User Experience (FTUE) & Usability Heuristics

- [ ] **First-5-Seconds Onboarding Clarity:** Landing and Lobby immediately communicate what CubeArena is, how to play, and what the reference face / scoring goal are.
- [ ] **Visibility of System Status & Disabled Affordances:** Disabled controls (`Start round`), ready resets after changing settings, copy confirmations, and active-round connection/scoring transitions clearly explain state.
- [ ] **Error Prevention, Recovery & State Preservation:** Plain-language inline errors preserve valid form inputs (e.g., email on failed login) and prevent accidental loss of progress.
- [ ] **Impatient Rage-Clicker Resilience:** Rapid double/triple-clicks on `Ready`, `Submit`, `Send`, and `Accept` settle cleanly with clear busy/disabled states and no confusing `409 duplicate` alerts.
- [ ] **Active-Round Detours & Browser-Proofing:** Opening `My Profile` mid-round preserves unsubmitted canvas strokes and keeps the room WebSocket alive; `Shift+Enter` vs `Enter` in chat and `Escape` menu dismissal behave predictably.
- [ ] **WCAG 2.2 Extreme Reflow (`320x568`) & Touch Ergonomics:** Zero horizontal overflow, usable canvas size, and comfortable touch targets (`>= 24x24px` minimum, ideally `44x44px` on mobile).

---

## Category 9 — Mobile Phone, Touch Drawing & Responsive Ergonomics

- [ ] **Real Touch Device Emulation (`device iphone-14|iphone-se|small-android`):** Authentic `hasTouch: true`, `isMobile: true`, mobile User-Agent, and DPR (`2x`–`3x`) across Auth, Lobby, Active Round, Results, Profile, and Legal pages.
- [ ] **Canvas Touch Drawing vs. Scroll Hijacking (`touch-draw vertical-drag`):** Verify `touch-action: none` on the drawing SVG so vertical finger strokes never scroll the page (`pageScrolledDuringDraw === false`).
- [ ] **iOS Auto-Zoom & Viewport Hygiene (`mobile-audit`):** Flag inputs/selects/textareas with `font-size < 16px` (triggers automatic zoom on iOS Safari) and check `<meta name="viewport">` does not block pinch-zoom (`user-scalable=no` / `maximum-scale=1`).
- [ ] **Thumb Targets & Mis-Tap Spacing (`44×44px`, `>= 8px` gap):** Check `smallTouchTargets` and `crowdedTargets` (especially `Clear` vs. `Submit` during active rounds and Lobby action buttons).
- [ ] **Soft Keyboard Squeeze (`iphone-keyboard`, `390×480`):** Verify Login, Room Chat compose/send, and Profile bio remain reachable when the on-screen keyboard halves vertical space.
- [ ] **Phone Landscape & Mid-Round Rotation (`iphone-landscape`, `844×390`):** Check canvas `fitsInViewport` in landscape and verify unsubmitted strokes survive portrait ↔ landscape viewport rotation.
- [ ] **Small Phone + Finnish Expansion (`375×667`, `fi`):** Catch horizontal overflow, clipped labels, and header wrapping when longer Finnish copy hits narrow phone screens.

---

## Recommended Roadmap to Expand `.scratch/ux-qa/`

1. **Add 2 tiny primitives to `daemon.ts`** (~30 lines):
   - `offline <true|false>` (uses `context.setOffline`) for Category 3 drop/reconnect tests.
   - `theme <gta|default|dark>` + `multi-tab` context helper for Category 5 sweeps.
2. **Add Mission 04 (`04-network-and-themes.md`):** Offline/reconnect mid-round + 3-theme visual contrast & responsive screenshot sweep.
3. **Add Mission 05 (`05-security-and-fuzzing.md`):** Zero-token security fuzz bot (CSWSH, BOLA, XSS, bad avatars, payload limits) + `flash` verification of UI error handling.
4. **Nightly / Pre-Evaluation Batch Script:** One shell script running Missions 01–05 sequentially, capturing Docker logs, running one batched Diagnosis Pass, and opening `qa dashboard` with the full report!

# Mission 09 — First-Time User Experience (FTUE) & Nielsen's 10 Usability Heuristics (Black-Box User Pass)

<!-- DOC_META: status=review version=1 -->

You are a **confused first-time human player** encountering **CubeArena** (`https://localhost:8443`) with zero prior knowledge of the rules, evaluating the site against **Nielsen's 10 Usability Heuristics** and browser-game FTUE best practices.

## Strict Black-Box Rules
- **DO NOT read any files in `srcs/`, `setup/`, or `dev-tools/`.**
- Refuse to guess: if a screen, button, icon, score, or disabled control doesn't explain itself clearly to a brand-new player, file a finding immediately with a screenshot!

## Steps
1. **First-5-Seconds Onboarding Clarity:**
   - Open `https://localhost:8443` fresh (`screenshot ftue-landing`). Evaluate: Can a brand-new visitor immediately understand *what* CubeArena is, *how to play*, and *why* they should create an account?
   - Sign up as `alice` and inspect the initial Lobby (`screenshot ftue-lobby-empty`). Is there any onboarding/how-to-play guide or quick explanation of the rules?
2. **Lobby Friction & Visibility of System Status:**
   - Create a Lobby, join bot `bob` with `--ready false` (`dev-tools/ux-qa/qa bot signup-join --player bob --room <ROOM_ID> --ready false`).
   - Observe the `Start round` button while neither player is ready (`screenshot ftue-lobby-disabled`): does the UI explain *why* `Start round` is disabled?
   - Mark `alice` ready, then change a Room Setting (e.g. Timer `15s` → `30s`) and observe what happens to `alice`'s `Ready` state — does the UI tell you that changing settings reset everyone's ready state?
   - Ready both `alice` and `bob`, click `Copy ID` (verify confirmation feedback), and click `Start round`.
3. **In-Round Rules Clarity & Feedback:**
   - Wait 2s (`screenshot ftue-active-round`). Ask as a first-timer: Does the drawing screen explain *what* the green lines are and *what* you are supposed to draw? Is there an Undo option (User Control & Freedom) or only full Clear?
   - Draw `cube-rough`, submit, have `bob` play, wait 1.5s, and inspect the **Results** screen (`screenshot ftue-results`).
   - Evaluate post-round learning loop: Can a first-time user understand how the percentage score was calculated, what the edge breakdown bars mean, which color is theirs vs. target vs. opponent, and how to start a rematch quickly?
4. **Control Freedom & Clutter Check:**
   - Check whether leaving a room or clicking `← Back to Lobby` mid-round has clear status/re-entry affordances, whether `Escape` / clicking outside closes the header account dropdown cleanly, and whether any redundant/stale UI copy adds cognitive clutter.
5. Capture Docker logs (`dev-tools/ux-qa/qa capture-docker-logs --run <runId>`) and report all findings.

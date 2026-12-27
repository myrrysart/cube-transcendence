# Sync README features, mutual friends workflow, and module table

- STATUS: CLOSED
- PRIORITY: 30
- TAGS: kind-docs

## Goal

Bring root `README.md` into full alignment with the live application and ft_transcendence v19.0 Chapter VI requirements (without duplicating roster task `20261021-155805` or final point lock-in `20261113-151606`).

## Evidence / Context

- Related open tasks: `20261021-155805` (Assign team roles and replace README placeholders), `20261113-151606` (recalculate 14+ module points), `20261221-122104-jyry-antor` (landing page copy).
- **Outdated descriptions found:** `README.md:62-68` still describes one-way personal friends ("does not automatically add you to their list"), whereas the live app implements mutual friend requests (verified in Mission 18).
- **Missing candidate modules in table:** Multiple languages (`en`, `fi`, `zh-CN`, 1 pt) and Game customization (style/projection/timer/close-rule + 3 themes, 1 pt; note `orthographic` is not currently in the multiplayer projection dropdown — verified in Mission 17). Also clarify that partial profile stats do NOT claim the 1-pt Game Statistics & Match History module.

## Acceptance Criteria

- Update `README.md` friends description to match mutual friend requests and Notifications.
- Update Features List and Modules table to list implemented candidate modules accurately (confirming evaluator overlap check between Standard User Management and User Interaction).
- Verify all 10 required Chapter VI sections are complete and accurate alongside `20261021-155805` and `20261113-151606`.

## Closure Note

Updated in PR #10 (`91de4e2` / `6b85ff1`): `README.md` (`DOC_META` `version=7`) now documents `./start.sh`, 735 seeded challenges, mutual friend requests & room invites, `FriendRequest`/`RoomInvitation` schema models, frontend tests, and **17 candidate module points**. Remaining team roster/roles/contributions and final 14+ pt confirmation stay tracked in `20261021-155805` and `20261113-151606`.

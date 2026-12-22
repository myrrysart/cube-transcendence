# Display Player ID on own profile or align README and privacy docs

- STATUS: OPEN
- PRIORITY: 40
- TAGS: ready,kind-fix

## Goal

Reconcile the mismatch between the profile UI and the documentation regarding sharing a Player ID.

## Evidence / Context

- **QA Finding:** `20261222-163647/F-001` (`contract_violation` / `low`, Mission 18).
- **Contract:** `srcs/md/player-profiles.md`.
- **Code / Doc Pointers:** `srcs/frontend/src/PlayerProfile.tsx:108-146`, `README.md:62-68`, `docs/privacy-policy.md:22-28`.
- **Observed:** `PlayerProfile.tsx` does not display `profile.id` anywhere on My Profile, while `README.md` and `docs/privacy-policy.md` tell users to share their Player ID from their profile.

## Acceptance Criteria

- Either render `profile.id` (with a copy button) on the signed-in user's own profile card, **or** update `README.md`, `docs/privacy-policy.md`, and `srcs/md/player-profiles.md` if Player ID sharing was intentionally removed.
- Behavior and documentation match cleanly during evaluation.

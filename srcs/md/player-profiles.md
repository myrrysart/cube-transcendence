# Player profiles and friends

<!-- DOC_META: status=ready version=5 -->
<!-- DOC_SYNC: Review after profile, avatar, friendship, session-presence or player navigation changes. -->

This increment targets the subject's two-point standard user-management module:
editable profile information, uploaded/default avatar, friends with online status,
and a player profile page. This profile increment alone does not claim statistics or generic file-upload
module points. Basic chat is a separate authorized increment; see
[room chat](room-chat.md) for the combined user-interaction candidate. Evaluation credit requires a complete demonstration.

## Data and access

Registered users can edit their own display name (existing 2–32 character rule)
and optional plain-text bio (at most 280 characters). Email, credentials and
session metadata are never included in another player's profile. Profile pages
and avatar endpoints require authentication; development guests cannot use the
profile/friends feature. Player UUIDs are shareable identifiers, not credentials.

User gains a bio, an optional WebP avatar and an avatar revision timestamp.
Avatars are at most 256 KiB PNG/JPEG/WebP inputs, at most four million decoded
pixels. Sharp decodes, rotates, resizes to 256×256 and re-encodes WebP, removing
metadata; SVG/animated/malformed files are rejected. Only encoded image bytes go
into PostgreSQL, avoiding another file-storage service or volume. A bundled SVG
is the default avatar. Avatar removal restores the default. Client validation
assists the user; server validation is authoritative at the HTTP boundary.

Friendships use a mutual friend-request workflow: sending a request notifies
the recipient, who can accept or decline it in Notifications. Accepting creates
a mutual friendship; self-friending is forbidden, and either player can remove
the friendship at any time. There is no email lookup or public user directory:
open profiles from room members, friends or a shared player ID.

## Presence and UI

Authenticated Multiplayer/profile screens send a heartbeat every 15 seconds.
A user is online when an unexpired account session has a heartbeat within 45
seconds. Logging out revokes that session immediately; another active session
can keep the user online. Closed/disconnected screens expire naturally, without
clearing another tab's session on unload. Presence is approximate, not proof
that the person is at the keyboard; background throttling may mark them offline.
Profile/friends data refresh every 15 seconds while displayed.

Profile pages are reachable through My profile, room member links, friends, and
an enter-player-ID field. Your own profile shows a selectable Player ID and a
copy button with translated success/failure feedback. Editing or viewing a profile keeps the multiplayer room
connection mounted and hides its board, preserving unsubmitted strokes. Return
to the game to continue. Backend practice is removed from the product UI; its
HTTP test routes remain opt-in for automated developer tests. Creator studio,
Solo practice, and the Protocol inspector are internal developer/authoring tools
excluded from end-user navigation.

## Verification

Use the existing test process with temporary PostgreSQL schemas. Cover private
fields/access, ownership, guest rejection, exact payload validation, malformed and
oversized images, avatar replacement/removal, migration data preservation,
idempotent friends, self/unknown IDs, multiple sessions, logout and presence expiry.

## API boundary

- GET /api/auth/session is a public, non-cacheable session-discovery boundary.
  It returns HTTP 200 with `{ authenticated: false, account: null }` for missing,
  expired, revoked or guest sessions. A valid registered session returns
  `{ authenticated: true, account: { id, label, avatarUrl } }` only. Email,
  credentials, session tokens and other private profile fields are excluded.
  The initial UI uses this endpoint; protected endpoints still reject anonymous
  requests with HTTP 401.
- GET /api/profile and PUT /api/profile read/edit only the signed-in account.
- POST /api/profile/avatar validates and replaces the current avatar; DELETE
  /api/profile/avatar restores the bundled default.
- GET /api/players/:id and GET /api/players/:id/avatar require a registered session
  and expose public profile/image data only.
- GET /api/friends lists the caller's mutual friends; POST /api/friends/:id/request
  sends a friend request; GET /api/notifications returns pending requests and
  room invites; POST /api/friend-requests/:id/accept and /decline resolve a
  request; DELETE /api/friends/:id removes a friendship.
- POST /api/profile/presence touches only the authenticated, unexpired session.

## Implementation verification — December 7, 2026

Frontend/backend builds and all 27 backend tests passed. The focused profile
suite also passed extended animated-WebP rejection and JPEG/WebP replacement
checks. An HTTPS proxy smoke verified profile editing, private-field filtering,
default/uploaded avatars, friends, presence/logout and persistence after an API
restart. Existing accounts retained their data through the additive migration.
Documentation checks passed.

## Acceptance verification — December 22–27, 2026

UX-QA Mission 18 (`20261222-163647`) verified profile editing, PNG avatar
upload, invalid SVG rejection preserving the existing avatar, default avatar
restore, mutual friend request decline/accept/remove, and online/logout
transitions across independent Playwright browser accounts. Player ID display,
copy, and whitespace-trim lookup fixes are covered by
`srcs/frontend/test/evaluation.test.mjs`; deterministic accessibility and layout
auditing (`audit-20261227T122830`) reported zero axe violations and zero
overflows. Backend integration tests cover 45-second idle presence expiry.

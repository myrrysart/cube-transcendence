# Basic room chat

<!-- DOC_META: status=ready version=2 -->
<!-- DOC_SYNC: Review after chat authorization, persistence, limits, room snapshots or chat UI changes. -->

Basic room chat plus existing profiles and friends targets the subject's two-point
user-interaction module. This is separate from standard user management; final
credit depends on demonstrating every requirement without duplicate claims.
It does not claim advanced chat (blocking, invitations, typing/read receipts).

## Contract

Registered room members can send plain-text messages before, during and after a
round. POST /api/rooms/:id/messages accepts exactly one text field, trimmed and
1–500 UTF-16 code units, excluding control characters except tab/newline. The
server derives the author from the session. No HTML, rich text, attachments,
private messages or moderation dashboard are introduced.

Messages persist as RoomMessage rows linked to Room and User, with UUID ID,
server timestamp and body. GET /api/rooms/:id/messages returns the latest 50 in
ascending timestamp/ID order. The same 50-message window is included in existing
authenticated room snapshots, including reconnect. All current room members,
including new joiners, can read that window; leaving removes read/write access.
Messages are retained with the room until the operator removes stored data; no
automatic cleanup or older-history browsing is implemented.

Posting serializes on the existing room row lock, shared with join/leave/start.
One message per sender per room per second is enforced using durable message
timestamps inside that transaction, including concurrent requests. Invalid input
is rejected once at the HTTP boundary. Read/write requires an unexpired account
session and current room membership; guest test sessions cannot use chat.

The existing 500 ms room snapshot loop delivers updates over WSS, without a new
socket protocol, queue, service or client polling loop. The UI shows sender name,
time and safely rendered text. Sending does not reset or disable the drawing
board. Drafts clear only after accepted sends and are retained across connection
loss. The UI disables sending while disconnected; reconnect restores the latest
window. Failed sends are not automatically retried, avoiding accidental duplicates.

## Verification

Check ownership/room isolation, validation, rate-limit races, bounded ordering,
real-time delivery during a timed round, reconnect, logout, membership removal and
retrieval after API restart. Re-run existing game/profile suites. Physical
separate-machine LAN rehearsal is tracked at the deployment/overview level in
[the project overview](project_overview.md).

## Implemented verification — December 7, 2026

Both application builds and all 34 backend tests passed, including existing game
and profile coverage plus chat membership, validation, concurrent rate limiting,
active-round delivery, reconnect, bounded ordering and another-API retrieval.
A certificate-verified HTTPS/WSS smoke sent a message to two players during a real
round, accepted a drawing afterward, and recovered the stored chat after an API
restart. Documentation checks passed.

## Acceptance verification — December 22–27, 2026

UX-QA Mission 18 (`20261222-163647`) verified pre/mid/post-round chat across
independent Playwright browser accounts with unsubmitted strokes intact,
clickable sender profile links, mutual friends, and leave-room access
revocation. Mission 19 (`20261222-164217`) passed with zero findings across
three players, covering offline drop/reconnect, reload recovery, and API restart
persistence. Deterministic auditing (`audit-20261227T122830`) reported zero
accessibility or layout overflow violations.

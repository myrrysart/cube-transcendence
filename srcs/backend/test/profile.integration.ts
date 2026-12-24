import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
import sharp from 'sharp';
import type { Account, PlayerProfile } from '../../core/protocol';
import { createApplication } from '../src/main';
import { Sessions } from '../src/sessions';

test('player profiles, safe avatars and session-aware friends', { timeout: 30000 }, async t => {
  assert.ok(process.env.DATABASE_URL);
  const original = process.env.DATABASE_URL;
  const url = new URL(original);
  assert.ok(['localhost', '127.0.0.1', 'db'].includes(url.hostname));
  const schema = `cube_profiles_${randomUUID().replaceAll('-', '')}`;
  url.searchParams.set('schema', schema);
  process.env.DATABASE_URL = url.toString();
  process.env.ENABLE_DEV_SESSION = 'true';
  const db = new PrismaClient();
  t.after(async () => { await db.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`); await db.$disconnect(); process.env.DATABASE_URL = original; });
  execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], { env: process.env, stdio: 'ignore' });

  await t.test('additive migration retains existing accounts with default profile values', async () => {
    const legacy = schema + '_legacy';
    const legacyUrl = new URL(url); legacyUrl.searchParams.set('schema', legacy);
    const old = new PrismaClient({ datasourceUrl: legacyUrl.toString() });
    await db.$executeRawUnsafe(`CREATE SCHEMA "${legacy}"`);
    t.after(async () => { await db.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${legacy}" CASCADE`); await old.$disconnect(); });
    for (const migration of ['202611160001_initial', '202611170001_accounts_rooms']) {
      for (const statement of readFileSync(`prisma/migrations/${migration}/migration.sql`, 'utf8').split(';').filter(text => text.trim())) await old.$executeRawUnsafe(statement);
    }
    const id = randomUUID();
    await old.$executeRaw`INSERT INTO "User" (id, label, email, "passwordHash") VALUES (${id}::uuid, 'Existing player', 'legacy@example.test', 'existing-hash')`;
    for (const statement of readFileSync('prisma/migrations/202612070001_player_profiles/migration.sql', 'utf8').split(';').filter(text => text.trim())) await old.$executeRawUnsafe(statement);
    const retained = await old.user.findUniqueOrThrow({ where: { id } });
    assert.equal(retained.passwordHash, 'existing-hash'); assert.equal(retained.bio, ''); assert.equal(retained.avatar, null);
  });

  const app = await createApplication(); await app.listen(0, '127.0.0.1');
  t.after(() => app.close());
  const base = await app.getUrl();
  const call = (path: string, cookie = '', method = 'GET', body?: unknown) => fetch(base + '/api' + path, {
    method, headers: { Cookie: cookie, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body),
  });
  const players: { account: Account; cookie: string }[] = [];
  for (const label of ['Alice', 'Bob', 'Carol']) {
    const signup = await call('/auth/signup', '', 'POST', { label, email: `${label}@example.test`, password: 'a long synthetic profile password' });
    assert.equal(signup.status, 201);
    players.push({ account: await signup.json() as Account, cookie: signup.headers.get('set-cookie')!.split(';')[0] });
  }
  const [alice, bob, carol] = players;
  const view = async (viewer: typeof alice, id: string) => (await (await call(`/players/${id}`, viewer.cookie)).json()) as PlayerProfile;
  const list = async (viewer: typeof alice) => (await (await call('/friends', viewer.cookie)).json()) as { players: PlayerProfile[] };

  await t.test('profiles are authenticated, account-only and exclude private fields', async () => {
    assert.equal((await call('/profile')).status, 401);
    assert.equal((await call(`/players/${alice.account.id}`)).status, 401);
    const guest = await app.get(Sessions).createGuest();
    const cookie = `cube_session=${guest.token}`;
    assert.equal((await call('/profile', cookie)).status, 403);
    assert.equal((await call('/friends', cookie)).status, 403);
    assert.equal((await call(`/players/${guest.id}`, alice.cookie)).status, 404);
    assert.equal((await call(`/players/${randomUUID()}`, alice.cookie)).status, 404);
    assert.equal((await call('/players/not-a-uuid', alice.cookie)).status, 400);
    const profile = await view(bob, alice.account.id);
    assert.deepEqual(Object.keys(profile).sort(), ['avatarUrl', 'bio', 'id', 'isFriend', 'joinedAt', 'label', 'online']);
    assert.equal(profile.avatarUrl, '/default-avatar.svg'); assert.equal(profile.bio, '');
  });

  await t.test('only the current profile can be edited and names propagate to rooms', async () => {
    for (const body of [null, {}, { label: 'x', bio: '' }, { label: 'Alice', bio: 'x'.repeat(281) }, { label: 'Alice', bio: '', id: bob.account.id }, { label: '<script>', bio: '' }]) {
      assert.equal((await call('/profile', alice.cookie, 'PUT', body)).status, 400);
    }
    const changed = await call('/profile', alice.cookie, 'PUT', { label: 'Alice Updated', bio: 'Learning perspective.' });
    assert.equal(changed.status, 200);
    assert.equal((await view(bob, alice.account.id)).bio, 'Learning perspective.');
    assert.equal((await view(alice, bob.account.id)).label, 'Bob');
    const room = await (await call('/rooms', alice.cookie, 'POST')).json() as { members: { label: string }[] };
    assert.equal(room.members[0].label, 'Alice Updated');
  });

  await t.test('avatars reject malformed, spoofed, oversized and excessive-pixel images', async () => {
    const oversizedPixels = await sharp({ create: { width: 2049, height: 2049, channels: 3, background: '#abc' } }).png().toBuffer();
    const animated = await sharp(Buffer.concat([Buffer.alloc(16 * 16 * 3, 50), Buffer.alloc(16 * 16 * 3, 200)]), { raw: { width: 16, height: 32, channels: 3, pageHeight: 16 } }).webp({ loop: 0, delay: [100, 100] }).toBuffer();
    assert.equal((await sharp(animated).metadata()).pages, 2);
    const invalid = [{ dataUrl: 'data:image/webp;base64,' + animated.toString('base64') }, null, {}, { dataUrl: 'data:image/svg+xml;base64,' + Buffer.from('<svg/>').toString('base64') },
      { dataUrl: 'data:image/png;base64,' + Buffer.from('not an image').toString('base64') },
      { dataUrl: 'data:image/png;base64,' + Buffer.alloc(256 * 1024 + 1).toString('base64') },
      { dataUrl: 'data:image/png;base64,' + oversizedPixels.toString('base64') },
      { dataUrl: 'data:image/png;base64,AAAA', userId: bob.account.id }];
    for (const body of invalid) assert.equal((await call('/profile/avatar', alice.cookie, 'POST', body)).status, 400);
    assert.equal((await view(alice, alice.account.id)).avatarUrl, '/default-avatar.svg');
  });

  await t.test('validated avatar bytes are re-encoded, persisted, private and removable', async () => {
    const png = await sharp({ create: { width: 30, height: 50, channels: 3, background: '#315b51' } }).png().withMetadata().toBuffer();
    const forged = await call('/profile/avatar', alice.cookie, 'POST', { dataUrl: 'data:image/jpeg;base64,' + png.toString('base64') });
    assert.equal(forged.status, 400);
    const uploaded = await call('/profile/avatar', alice.cookie, 'POST', { dataUrl: 'data:image/png;base64,' + png.toString('base64') });
    assert.equal(uploaded.status, 201);
    const profile = await uploaded.json() as PlayerProfile;
    assert.match(profile.avatarUrl, /^\/api\/players\/.*\/avatar\?v=/);
    assert.deepEqual(await (await call('/auth/session', alice.cookie)).json(), { authenticated: true, account: { id: profile.id, label: profile.label, avatarUrl: profile.avatarUrl } });
    assert.equal((await call(`/players/${alice.account.id}/avatar`)).status, 401);
    const image = await fetch(base + profile.avatarUrl, { headers: { Cookie: bob.cookie } });
    assert.equal(image.headers.get('content-type'), 'image/webp'); assert.equal(image.headers.get('x-content-type-options'), 'nosniff');
    const bytes = Buffer.from(await image.arrayBuffer()); const metadata = await sharp(bytes).metadata();
    assert.equal(metadata.format, 'webp'); assert.equal(metadata.width, 256); assert.equal(metadata.height, 256); assert.equal(metadata.exif, undefined);
    assert.deepEqual(Buffer.from((await db.user.findUniqueOrThrow({ where: { id: alice.account.id } })).avatar!), bytes);
    for (const format of ['jpeg', 'webp'] as const) {
      const replacement = await sharp(png).toFormat(format).toBuffer();
      const response = await call('/profile/avatar', alice.cookie, 'POST', { dataUrl: `data:image/${format};base64,${replacement.toString('base64')}` });
      assert.equal(response.status, 201);
      const current = await db.user.findUniqueOrThrow({ where: { id: alice.account.id } });
      assert.equal((await sharp(Buffer.from(current.avatar!)).metadata()).format, 'webp');
    }
    await call('/profile/avatar', bob.cookie, 'DELETE');
    assert.notEqual((await view(alice, alice.account.id)).avatarUrl, '/default-avatar.svg');
    assert.equal((await call('/profile/avatar', alice.cookie, 'DELETE')).status, 200);
    assert.equal((await view(alice, alice.account.id)).avatarUrl, '/default-avatar.svg');
    assert.equal((await call(`/players/${alice.account.id}/avatar`, bob.cookie)).status, 404);
  });

  await t.test('friend requests are idempotent, mutual on acceptance and removable', async () => {
    assert.equal((await call(`/friends/${alice.account.id}/request`, alice.cookie, 'POST')).status, 400);
    assert.equal((await call(`/friends/${randomUUID()}/request`, alice.cookie, 'POST')).status, 404);
    const requests = await Promise.all([
      call(`/friends/${bob.account.id}/request`, alice.cookie, 'POST'),
      call(`/friends/${bob.account.id}/request`, alice.cookie, 'POST'),
    ]);
    assert.ok(requests.every(reply => reply.status === 201));
    assert.equal((await list(alice)).players.length, 0);
    assert.equal((await list(bob)).players.length, 0);
    const notifications = await (await call('/notifications', bob.cookie)).json() as { friendRequests: { id: string }[] };
    assert.equal(notifications.friendRequests.length, 1);
    assert.equal((await call(`/friend-requests/${notifications.friendRequests[0].id}/accept`, bob.cookie, 'POST')).status, 201);
    assert.equal((await list(alice)).players.length, 1);
    assert.equal((await list(bob)).players.length, 1);
    assert.equal((await view(alice, bob.account.id)).isFriend, true);

    assert.equal((await call('/profile/stats', bob.cookie)).status, 200);
    assert.equal((await call(`/players/${bob.account.id}/stats`, alice.cookie)).status, 200);
    assert.equal((await call(`/players/${bob.account.id}/stats`, carol.cookie)).status, 403);
    assert.equal((await call(`/players/${randomUUID()}/stats`, alice.cookie)).status, 403);

    await call(`/friends/${bob.account.id}`, carol.cookie, 'DELETE');
    assert.equal((await list(alice)).players.length, 1);
    await call(`/friends/${bob.account.id}`, alice.cookie, 'DELETE');
    await call(`/friends/${bob.account.id}`, alice.cookie, 'DELETE');
    assert.equal((await list(alice)).players.length, 0);
    assert.equal((await list(bob)).players.length, 0);
  });

  await t.test('online status follows session heartbeat, expiry and logout across devices', async () => {
    const request = await call(`/friends/${bob.account.id}/request`, alice.cookie, 'POST');
    assert.equal(request.status, 201);
    const notifications = await (await call('/notifications', bob.cookie)).json() as { friendRequests: { id: string }[] };
    assert.equal((await call(`/friend-requests/${notifications.friendRequests[0].id}/accept`, bob.cookie, 'POST')).status, 201);
    assert.equal((await list(alice)).players[0].online, false);
    assert.equal((await call('/profile/presence', bob.cookie, 'POST')).status, 201);
    assert.equal((await list(alice)).players[0].online, true);
    await db.session.updateMany({ where: { userId: bob.account.id }, data: { lastSeenAt: new Date(Date.now() - 46000) } });
    assert.equal((await list(alice)).players[0].online, false);
    const token = await app.get(Sessions).issue(bob.account.id, 'account');
    const otherCookie = `cube_session=${token}`;
    await call('/profile/presence', bob.cookie, 'POST'); await call('/profile/presence', otherCookie, 'POST');
    await call('/auth/logout', bob.cookie, 'POST');
    assert.equal((await list(alice)).players[0].online, true);
    await call('/auth/logout', otherCookie, 'POST');
    assert.equal((await list(alice)).players[0].online, false);
    assert.equal((await call('/profile/presence', otherCookie, 'POST')).status, 401);
    const expired = await app.get(Sessions).issue(bob.account.id, 'account');
    await db.session.updateMany({ where: { userId: bob.account.id }, data: { lastSeenAt: new Date(), expiresAt: new Date(Date.now() - 1) } });
    assert.equal((await list(alice)).players[0].online, false);
    assert.equal((await call('/profile/presence', `cube_session=${expired}`, 'POST')).status, 401);
    await call(`/friends/${bob.account.id}`, alice.cookie, 'DELETE');
    assert.equal((await list(alice)).players.length, 0);
  });
});

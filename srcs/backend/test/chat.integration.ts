import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { setTimeout } from 'node:timers/promises';
import { PrismaClient } from '@prisma/client';
import { WebSocket } from 'ws';
import type { Account, ChatMessage, RoomView } from '../../core/protocol';
import { createApplication } from '../src/main';
import { Sessions } from '../src/sessions';

test('private persisted room chat during play and reconnect', { timeout: 30000 }, async t => {
  assert.ok(process.env.DATABASE_URL);
  const original = process.env.DATABASE_URL;
  const url = new URL(original);
  assert.ok(['localhost', '127.0.0.1', 'db'].includes(url.hostname));
  const schema = 'cube_chat_' + randomUUID().replaceAll('-', '');
  url.searchParams.set('schema', schema); process.env.DATABASE_URL = url.toString(); process.env.ENABLE_DEV_SESSION = 'true';
  const db = new PrismaClient();
  t.after(async () => { await db.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`); await db.$disconnect(); process.env.DATABASE_URL = original; });
  execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], { env: process.env, stdio: 'ignore' });
  execFileSync(process.execPath, ['dist/backend/src/seed.js'], { env: process.env, stdio: 'ignore' });
  const app = await createApplication(); await app.listen(0, '127.0.0.1');
  t.after(() => app.close());
  const base = await app.getUrl();
  const call = (path: string, cookie = '', method = 'GET', body?: unknown) => fetch(base + '/api' + path, { method, headers: { Cookie: cookie, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const players: { account: Account; cookie: string }[] = [];
  for (const label of ['Alice', 'Bob', 'Outsider']) {
    const reply = await call('/auth/signup', '', 'POST', { label, email: `${label}@example.test`, password: 'a long synthetic chat password' });
    assert.equal(reply.status, 201); players.push({ account: await reply.json() as Account, cookie: reply.headers.get('set-cookie')!.split(';')[0] });
  }
  const [alice, bob, outsider] = players;
  const room = await (await call('/rooms', alice.cookie, 'POST')).json() as RoomView;
  await call(`/rooms/${room.roomId}/join`, bob.cookie, 'POST');
  const path = `/rooms/${room.roomId}/messages`;
  const history = async (cookie: string) => (await (await call(path, cookie)).json()) as { messages: ChatMessage[] };
  const sockets: WebSocket[] = [];
  t.after(() => { for (const socket of sockets) socket.terminate(); });
  const live = (cookie: string) => {
    const state = { room: undefined as RoomView | undefined };
    const socket = new WebSocket(base.replace('http:', 'ws:') + `/api/events?roomId=${room.roomId}`, { headers: { Cookie: cookie, Origin: process.env.APP_ORIGIN?.split(',')[0].trim() ?? 'http://127.0.0.1:5173' } });
    sockets.push(socket); socket.on('message', raw => { state.room = (JSON.parse(String(raw)) as { room: RoomView }).room; }); socket.on('error', () => undefined);
    return { state, socket };
  };
  const waitFor = async (predicate: () => boolean) => {
    for (const index of Array.from({ length: 100 }, (_, i) => i)) {
      if (predicate()) return;
      assert.ok(index < 99, 'Expected chat snapshot was not delivered.'); await setTimeout(50);
    }
  };
  const feeds = [live(alice.cookie), live(bob.cookie)];
  await waitFor(() => feeds.every(feed => !!feed.state.room));

  await t.test('authentication, membership, guest and payload boundaries protect messages', async () => {
    assert.equal((await call(path)).status, 401);
    assert.equal((await call(path, '', 'POST', { text: 'hello' })).status, 401);
    assert.equal((await call(path, outsider.cookie)).status, 404);
    assert.equal((await call(path, outsider.cookie, 'POST', { text: 'hello' })).status, 404);
    const guest = await app.get(Sessions).createGuest();
    assert.equal((await call(path, `cube_session=${guest.token}`)).status, 403);
    for (const input of [null, {}, { text: '' }, { text: ' \n ' }, { text: 'x'.repeat(501) }, { text: '\u0000' }, { text: 42 }, { text: 'forged', authorId: bob.account.id }]) {
      assert.equal((await call(path, alice.cookie, 'POST', input)).status, 400);
    }
    assert.equal((await call(`/rooms/${randomUUID()}/messages`, alice.cookie, 'POST', { text: 'hello' })).status, 404);
    assert.equal(await db.roomMessage.count(), 0);
  });

  await t.test('messages have server identity, safe plain text and common live delivery', async () => {
    const response = await call(path, alice.cookie, 'POST', { text: '  Hello <script>alert(1)</script>\nteam!  ' });
    assert.equal(response.status, 201);
    const { message } = await response.json() as { message: ChatMessage };
    assert.equal(message.authorId, alice.account.id); assert.equal(message.text, 'Hello <script>alert(1)</script>\nteam!');
    assert.deepEqual(Object.keys(message).sort(), ['authorId', 'createdAt', 'id', 'label', 'text']);
    await waitFor(() => feeds.every(feed => feed.state.room?.messages.some(item => item.id === message.id) ?? false));
    assert.deepEqual(feeds[0].state.room!.messages, feeds[1].state.room!.messages);
    assert.deepEqual((await history(alice.cookie)).messages, feeds[0].state.room!.messages);
  });

  await t.test('transactional rate limit handles simultaneous sends without affecting another sender', async () => {
    assert.equal((await call(path, alice.cookie, 'POST', { text: 'too fast' })).status, 429);
    await db.roomMessage.updateMany({ where: { authorId: alice.account.id }, data: { createdAt: new Date(Date.now() - 2000) } });
    const requests = await Promise.all(['One', 'Two'].map(text => call(path, alice.cookie, 'POST', { text })));
    assert.equal(requests.filter(reply => reply.status === 201).length, 1);
    assert.equal(requests.filter(reply => reply.status === 429).length, 1);
    assert.equal((await call(path, bob.cookie, 'POST', { text: 'Bob here' })).status, 201);
    assert.equal(await db.roomMessage.count(), 3);
  });

  await t.test('chat remains available during a round and reconnect restores accepted messages', async () => {
    for (const player of [alice, bob]) await call(`/rooms/${room.roomId}/ready`, player.cookie, 'POST', { ready: true });
    const started = await (await call(`/rooms/${room.roomId}/start`, alice.cookie, 'POST')).json() as RoomView;
    assert.ok(started.prompt);
    await setTimeout(Math.max(0, Date.parse(started.prompt.startsAt) - Date.now()) + 10);
    await db.roomMessage.updateMany({ where: { authorId: alice.account.id }, data: { createdAt: new Date(Date.now() - 2000) } });
    const sent = await call(path, alice.cookie, 'POST', { text: 'Good luck during this round!' });
    assert.equal(sent.status, 201);
    const { message } = await sent.json() as { message: ChatMessage };
    await waitFor(() => feeds[1].state.room?.messages.some(item => item.id === message.id) ?? false);
    assert.equal(feeds[1].state.room!.prompt!.roundId, started.prompt.roundId);
    feeds[0].socket.close(); const recovered = live(alice.cookie);
    await waitFor(() => recovered.state.room?.messages.some(item => item.id === message.id) ?? false);
    assert.equal(recovered.state.room!.messages.filter(item => item.id === message.id).length, 1);
  });

  await t.test('latest-window ordering is bounded and stored history survives another API instance', async () => {
    const before = Date.now() - 100000;
    await db.roomMessage.createMany({ data: Array.from({ length: 60 }, (_, i) => ({ roomId: room.roomId, authorId: alice.account.id, text: `history ${i}`, createdAt: new Date(before + i) })) });
    const records = (await history(alice.cookie)).messages;
    assert.equal(records.length, 50);
    assert.deepEqual(records, [...records].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id)));
    assert.equal(records.some(item => item.text === 'history 0'), false);
    const restarted = await createApplication(); await restarted.listen(0, '127.0.0.1');
    const response = await fetch((await restarted.getUrl()) + '/api' + path, { headers: { Cookie: alice.cookie } });
    assert.deepEqual((await response.json() as { messages: ChatMessage[] }).messages, records);
    await restarted.close();
  });

  await t.test('leaving, session revocation and other rooms cannot access chat', async () => {
    const otherRoom = await (await call('/rooms', outsider.cookie, 'POST')).json() as RoomView;
    assert.equal((await call(`/rooms/${otherRoom.roomId}/messages`, alice.cookie)).status, 404);
    assert.deepEqual(otherRoom.messages, []);
    await call(`/rooms/${room.roomId}/leave`, bob.cookie, 'POST');
    assert.equal((await call(path, bob.cookie)).status, 404);
    assert.equal((await call(path, bob.cookie, 'POST', { text: 'after leaving' })).status, 404);
    await call('/auth/logout', alice.cookie, 'POST');
    assert.equal((await call(path, alice.cookie)).status, 401);
    assert.equal((await call(path, alice.cookie, 'POST', { text: 'after logout' })).status, 401);
  });
});

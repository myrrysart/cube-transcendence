import type { Browser, BrowserContext, Page } from 'playwright';

export type BotLogEvent = {
  readonly ts: string;
  readonly player: string;
  readonly kind: 'bot' | 'console' | 'pageerror' | 'http_error' | 'ws';
  readonly message: string;
};

export type PlayerSession = {
  readonly name: string;
  readonly context: BrowserContext;
  readonly page: Page;
  readonly events: BotLogEvent[];
  email?: string;
  password?: string;
  label?: string;
};

export async function drawOnCanvas(
  page: Page,
  presetOrStrokes: string | readonly (readonly (readonly [number, number])[])[],
): Promise<{ readonly drawn: number; readonly selector: string }> {
  const selectors = [
    'svg[aria-label="Round drawing canvas"]',
    'svg[aria-label*="drawing" i]',
    'svg[role="img"]',
  ];
  let target = page.locator(selectors[0]).first();
  let usedSelector = selectors[0];
  for (const sel of selectors) {
    const loc = page.locator(sel).first();
    if (await loc.isVisible().catch(() => false)) {
      target = loc;
      usedSelector = sel;
      break;
    }
  }
  const box = await target.boundingBox();
  if (!box || box.width < 10 || box.height < 10) {
    throw new Error(`Drawing canvas not visible or too small (${usedSelector})`);
  }

  let strokes: readonly (readonly (readonly [number, number])[])[];
  if (Array.isArray(presetOrStrokes)) {
    strokes = presetOrStrokes;
  } else if (presetOrStrokes === 'dot') {
    strokes = [[[0.5, 0.5]]];
  } else if (presetOrStrokes === 'scribble') {
    strokes = [
      [[0.15, 0.2], [0.85, 0.25], [0.2, 0.75], [0.8, 0.8]],
      [[0.3, 0.15], [0.7, 0.85]],
    ];
  } else if (presetOrStrokes === 'outside') {
    // Starts inside canvas, drags well past right/bottom edge, releases outside
    await page.mouse.move(box.x + 0.4 * box.width, box.y + 0.4 * box.height);
    await page.mouse.down();
    await page.mouse.move(box.x + 1.25 * box.width, box.y + 0.55 * box.height, { steps: 10 });
    await page.mouse.up();
    return { drawn: 1, selector: usedSelector };
  } else if (presetOrStrokes === 'empty') {
    strokes = [];
  } else {
    // 'cube-rough' default: 5 perspective-like strokes across the middle canvas
    strokes = [
      [[0.32, 0.34], [0.66, 0.32]],
      [[0.66, 0.32], [0.68, 0.66]],
      [[0.32, 0.34], [0.34, 0.68]],
      [[0.34, 0.68], [0.68, 0.66]],
      [[0.32, 0.34], [0.46, 0.22], [0.78, 0.21], [0.66, 0.32]],
    ];
  }

  for (const stroke of strokes) {
    if (stroke.length === 0) continue;
    const [sx, sy] = stroke[0];
    await page.mouse.move(box.x + sx * box.width, box.y + sy * box.height);
    await page.mouse.down();
    for (let i = 1; i < stroke.length; i++) {
      const [px, py] = stroke[i];
      await page.mouse.move(box.x + px * box.width, box.y + py * box.height, { steps: 6 });
    }
    await page.mouse.up();
  }
  return { drawn: strokes.length, selector: usedSelector };
}

async function apiFetchInPage<T>(
  page: Page,
  path: string,
  method = 'GET',
  body?: unknown,
): Promise<{ readonly status: number; readonly ok: boolean; readonly data: T }> {
  return page.evaluate(
    async ({ path, method, body }) => {
      const res = await fetch(`/api${path}`, {
        method,
        credentials: 'include',
        headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const text = await res.text();
      let parsed: unknown = text;
      try {
        parsed = text ? JSON.parse(text) : null;
      } catch {
        // leave as text
      }
      return { status: res.status, ok: res.ok, data: parsed as T };
    },
    { path, method, body },
  );
}

export async function ensureBotSignedUp(
  session: PlayerSession,
  baseUrl: string,
  runId: string,
): Promise<{ readonly id: string; readonly label: string; readonly email: string }> {
  const email = session.email ?? `qa-${runId}-${session.name}@qa.local`;
  const password = session.password ?? `QaPass!${runId}`;
  const label = session.label ?? `Bot ${session.name}`;
  session.email = email;
  session.password = password;
  session.label = label;

  if (!session.page.url().startsWith(baseUrl)) {
    await session.page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  }

  const me = await apiFetchInPage<{ id: string; label: string }>(session.page, '/auth/me');
  if (me.ok && me.data?.id) {
    return { id: me.data.id, label: me.data.label, email };
  }

  const signed = await apiFetchInPage<{ id: string; label: string }>(
    session.page,
    '/auth/signup',
    'POST',
    { email, password, label },
  );
  if (signed.ok && signed.data?.id) {
    return { id: signed.data.id, label: signed.data.label, email };
  }

  const logged = await apiFetchInPage<{ id: string; label: string }>(
    session.page,
    '/auth/login',
    'POST',
    { email, password },
  );
  if (!logged.ok || !logged.data?.id) {
    throw new Error(`Bot ${session.name} auth failed: signup=${signed.status} login=${logged.status}`);
  }
  return { id: logged.data.id, label: logged.data.label, email };
}

export async function runBotAction(
  getSession: (name: string) => Promise<PlayerSession>,
  baseUrl: string,
  runId: string,
  action: string,
  params: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const player = String(params.player ?? 'bob');
  const roomId = typeof params.room === 'string' ? params.room : '';

  if (action === 'signup-join') {
    const session = await getSession(player);
    const account = await ensureBotSignedUp(session, baseUrl, runId);
    if (!roomId) throw new Error('bot signup-join requires --room <roomId>');
    const joined = await apiFetchInPage<Record<string, unknown>>(
      session.page,
      `/rooms/${roomId}/join`,
      'POST',
    );
    await session.page.evaluate((rid) => localStorage.setItem('cube-room', rid), roomId);
    await session.page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    // Ensure we navigate to Multiplayer tab if not already active
    const mpBtn = session.page.getByRole('button', { name: /multiplayer/i }).first();
    if (await mpBtn.isVisible().catch(() => false)) {
      await mpBtn.click().catch(() => undefined);
    }
    await session.page.waitForTimeout(400);
    if (params.ready !== false) {
      await apiFetchInPage(session.page, `/rooms/${roomId}/ready`, 'POST', { ready: true });
    }
    return { ok: joined.ok, status: joined.status, player, account, roomId, ready: params.ready !== false };
  }

  if (action === 'ready') {
    const session = await getSession(player);
    await ensureBotSignedUp(session, baseUrl, runId);
    const targetRoom = roomId || (await session.page.evaluate(() => localStorage.getItem('cube-room') ?? ''));
    if (!targetRoom) throw new Error('bot ready requires --room or an active room in localStorage');
    const ready = params.ready !== false;
    const res = await apiFetchInPage(session.page, `/rooms/${targetRoom}/ready`, 'POST', { ready });
    return { ok: res.ok, status: res.status, player, roomId: targetRoom, ready };
  }

  if (action === 'play') {
    const session = await getSession(player);
    await ensureBotSignedUp(session, baseUrl, runId);
    const behavior = String(params.behavior ?? 'normal');
    const targetRoom = roomId || (await session.page.evaluate(() => localStorage.getItem('cube-room') ?? ''));
    if (!targetRoom) throw new Error('bot play requires --room');

    // Wait up to 8s for active round to start
    let roundId = '';
    let startsAt = 0;
    for (let i = 0; i < 32; i++) {
      const view = await apiFetchInPage<{ prompt?: { roundId: string; startsAt: string } | null }>(
        session.page,
        `/rooms/${targetRoom}`,
      );
      if (view.ok && view.data?.prompt?.roundId) {
        roundId = view.data.prompt.roundId;
        startsAt = Date.parse(view.data.prompt.startsAt);
        break;
      }
      await session.page.waitForTimeout(250);
    }
    if (!roundId) throw new Error(`Bot ${player} saw no active round in room ${targetRoom}`);

    const waitMs = Math.max(0, startsAt - Date.now()) + 150;
    if (waitMs > 0 && waitMs < 10000) await session.page.waitForTimeout(waitMs);

    if (behavior === 'disconnect') {
      await session.page.reload({ waitUntil: 'domcontentloaded' });
      return { ok: true, player, behavior, roundId, note: 'reloaded mid-round without submitting' };
    }

    const drawing =
      behavior === 'empty'
        ? { inputVersion: 1, strokes: [] }
        : {
            inputVersion: 1,
            strokes: [
              { points: [{ x: 0.25, y: 0.3 }, { x: 0.72, y: 0.32 }] },
              { points: [{ x: 0.72, y: 0.32 }, { x: 0.7, y: 0.74 }] },
              { points: [{ x: 0.25, y: 0.3 }, { x: 0.28, y: 0.72 }, { x: 0.7, y: 0.74 }] },
            ],
          };

    if (behavior === 'double-submit') {
      const results = await session.page.evaluate(
        async ({ roundId, drawing }) => {
          const send = () =>
            fetch(`/api/rounds/${roundId}/submission`, {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(drawing),
            }).then(async (r) => ({ status: r.status, body: await r.text() }));
          return Promise.all([send(), send(), send()]);
        },
        { roundId, drawing },
      );
      return { ok: true, player, behavior, roundId, results };
    }

    if (behavior === 'chaos') {
      // Send a chat burst + invalid submission + valid submission
      const invalid = await apiFetchInPage(session.page, `/rounds/${roundId}/submission`, 'POST', {
        inputVersion: 1,
        strokes: [{ points: [{ x: 2.5, y: -1 }] }],
      });
      const valid = await apiFetchInPage(session.page, `/rounds/${roundId}/submission`, 'POST', drawing);
      return { ok: valid.ok, player, behavior, roundId, invalidStatus: invalid.status, validStatus: valid.status };
    }

    const submitted = await apiFetchInPage(session.page, `/rounds/${roundId}/submission`, 'POST', drawing);
    return { ok: submitted.ok, status: submitted.status, player, behavior, roundId };
  }

  if (action === 'chat-spam') {
    const session = await getSession(player);
    await ensureBotSignedUp(session, baseUrl, runId);
    const targetRoom = roomId || (await session.page.evaluate(() => localStorage.getItem('cube-room') ?? ''));
    if (!targetRoom) throw new Error('bot chat-spam requires --room');
    const count = Math.min(10, Math.max(1, Number(params.count ?? 5)));
    const statuses = await session.page.evaluate(
      async ({ targetRoom, count }) => {
        const reqs = Array.from({ length: count }, (_, i) =>
          fetch(`/api/rooms/${targetRoom}/messages`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: `chaos burst #${i + 1} <script>alert(1)</script>` }),
          }).then((r) => r.status),
        );
        return Promise.all(reqs);
      },
      { targetRoom, count },
    );
    return { ok: true, player, roomId: targetRoom, statuses };
  }

  if (action === 'race-join') {
    if (!roomId) throw new Error('bot race-join requires --room <roomId>');
    const names = String(params.players ?? 'bob,charlie,dave,eve')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const sessions = await Promise.all(names.map((n) => getSession(n)));
    await Promise.all(sessions.map((s) => ensureBotSignedUp(s, baseUrl, runId)));
    const results = await Promise.all(
      sessions.map(async (s) => {
        const res = await apiFetchInPage(s.page, `/rooms/${roomId}/join`, 'POST');
        if (res.ok) {
          await s.page.evaluate((rid) => localStorage.setItem('cube-room', rid), roomId);
        }
        return { player: s.name, status: res.status, ok: res.ok };
      }),
    );
    return { ok: true, roomId, results };
  }

  if (action === 'security-fuzz') {
    if (!roomId) throw new Error('bot security-fuzz requires --room <roomId>');
    const memberName = String(params.player ?? 'bob');
    const outsiderName = String(params.outsider ?? 'eve');
    const member = await getSession(memberName);
    const outsider = await getSession(outsiderName);
    const memberAcct = await ensureBotSignedUp(member, baseUrl, runId);
    await ensureBotSignedUp(outsider, baseUrl, runId);

    // 1. BOLA / IDOR checks by outsider (non-member)
    const bola = {
      getRoom: (await apiFetchInPage(outsider.page, `/rooms/${roomId}`)).status,
      postChat: (await apiFetchInPage(outsider.page, `/rooms/${roomId}/messages`, 'POST', { text: 'intruder' })).status,
      postSettings: (await apiFetchInPage(outsider.page, `/rooms/${roomId}/settings`, 'POST', { durationSeconds: 60, closeRule: 'first_submission' })).status,
      postStart: (await apiFetchInPage(outsider.page, `/rooms/${roomId}/start`, 'POST')).status,
      postReady: (await apiFetchInPage(outsider.page, `/rooms/${roomId}/ready`, 'POST', { ready: true })).status,
    };

    // 2. Host privilege escalation checks by non-host member
    const hostEscalation = {
      postSettings: (await apiFetchInPage(member.page, `/rooms/${roomId}/settings`, 'POST', { durationSeconds: 60, closeRule: 'first_submission' })).status,
      postStart: (await apiFetchInPage(member.page, `/rooms/${roomId}/start`, 'POST')).status,
    };

    // 3. Avatar upload fuzzing on member (JSON dataUrl: SVG XSS, oversized >256KiB, corrupt JPEG, valid 1x1 PNG)
    const avatarFuzz = await member.page.evaluate(async () => {
      const upload = async (dataUrl: string) => {
        const r = await fetch('/api/profile/avatar', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl }),
        });
        return { status: r.status, body: (await r.text()).slice(0, 140) };
      };
      const svgXss = await upload('data:image/svg+xml;base64,' + btoa('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'));
      const oversized = await upload('data:image/png;base64,' + 'A'.repeat(380 * 1024));
      const corruptJpg = await upload('data:image/jpeg;base64,' + btoa('definitely not a real jpeg'));
      const validPng = await upload('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=');
      return { svgXss, oversized, corruptJpg, validPng };
    });

    // 4. Privacy & active-round payload leak audit
    const roomView = await apiFetchInPage<Record<string, unknown>>(member.page, `/rooms/${roomId}`);
    const members = Array.isArray((roomView.data as Record<string, unknown>)?.members)
      ? ((roomView.data as Record<string, unknown>).members as Array<Record<string, unknown>>)
      : [];
    const hostId = String((roomView.data as Record<string, unknown>)?.hostId ?? '');
    const hostProfile = hostId
      ? await apiFetchInPage<Record<string, unknown>>(outsider.page, `/players/${hostId}`)
      : null;
    const promptObj = (roomView.data as Record<string, unknown>)?.prompt as Record<string, unknown> | null | undefined;

    // 5. CSWSH forged Origin check (raw TLS HTTP upgrade against localhost:8443)
    const cswsh = await new Promise<{ readonly status: number; readonly raw: string }>((resolve) => {
      const tls = require('node:tls') as typeof import('node:tls');
      const u = new URL(baseUrl);
      const sock = tls.connect(
        { host: u.hostname, port: Number(u.port || 443), rejectUnauthorized: false },
        () => {
          sock.write(
            `GET /api/events?roomId=${roomId} HTTP/1.1\r\n` +
            `Host: ${u.host}\r\n` +
            `Origin: https://evil.example\r\n` +
            `Upgrade: websocket\r\n` +
            `Connection: Upgrade\r\n` +
            `Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n` +
            `Sec-WebSocket-Version: 13\r\n\r\n`,
          );
        },
      );
      let buf = '';
      sock.on('data', (chunk) => {
        buf += chunk.toString('utf8');
        if (buf.includes('\r\n\r\n')) {
          const m = buf.match(/^HTTP\/\d\.\d\s+(\d+)/);
          sock.destroy();
          resolve({ status: m ? Number(m[1]) : 0, raw: buf.slice(0, 140) });
        }
      });
      sock.on('error', (err) => resolve({ status: -1, raw: String(err) }));
      setTimeout(() => { sock.destroy(); resolve({ status: -2, raw: 'timeout' }); }, 3000);
    });

    return {
      ok: true,
      roomId,
      member: memberAcct.label,
      bola,
      hostEscalation,
      avatarFuzz,
      privacy: {
        hostProfileKeys: hostProfile?.data && typeof hostProfile.data === 'object' ? Object.keys(hostProfile.data) : [],
        leaksEmail: JSON.stringify(hostProfile?.data ?? {}).includes('@'),
        memberCount: members.length,
        activePromptKeys: promptObj ? Object.keys(promptObj) : [],
        activePromptLeaksTargetEdges: Array.isArray(promptObj?.cubeEdges) &&
          (promptObj.cubeEdges as Array<Record<string, unknown>>).some((e) => e.role === 'target'),
      },
      cswsh,
    };
  }

  if (action === 'subject-fuzz') {
    if (!roomId) throw new Error('bot subject-fuzz requires --room <roomId>');
    const memberName = String(params.player ?? 'bob');
    const outsiderName = String(params.outsider ?? 'eve');
    const checkLeave = params['check-leave'] === true || params['check-leave'] === 'true';
    const member = await getSession(memberName);
    const outsider = await getSession(outsiderName);
    const memberAcct = await ensureBotSignedUp(member, baseUrl, runId);
    await ensureBotSignedUp(outsider, baseUrl, runId);

    // 1. Direct backend validation bypass checks (no auth burst; preserves 20 req/min limit)
    const beforeProfile = await apiFetchInPage<{ label?: string; bio?: string }>(member.page, '/profile');
    const badLabel = await apiFetchInPage(member.page, '/profile', 'PUT', { label: 'a', bio: '' });
    const badBioLen = await apiFetchInPage(member.page, '/profile', 'PUT', { label: memberAcct.label, bio: 'x'.repeat(281) });
    const xssBio = await apiFetchInPage(member.page, '/profile', 'PUT', { label: memberAcct.label, bio: '<img src=x onerror=alert(1)>' });
    const readXssBio = await apiFetchInPage<{ bio?: string }>(member.page, '/profile');
    if (beforeProfile.ok && beforeProfile.data) {
      await apiFetchInPage(member.page, '/profile', 'PUT', {
        label: beforeProfile.data.label ?? memberAcct.label,
        bio: beforeProfile.data.bio ?? '',
      });
    }

    const emptyChat = await apiFetchInPage(member.page, `/rooms/${roomId}/messages`, 'POST', { text: '   ' });
    const longChat = await apiFetchInPage(member.page, `/rooms/${roomId}/messages`, 'POST', { text: 'z'.repeat(501) });
    // Wait briefly in case a prior test just hit the 1 msg/sec/room/sender throttle
    await member.page.waitForTimeout(1100);
    const sqliChat = await apiFetchInPage(member.page, `/rooms/${roomId}/messages`, 'POST', { text: "'; DROP TABLE \"User\"; --" });
    const dbStillAlive = await apiFetchInPage<Record<string, unknown>>(member.page, `/rooms/${roomId}`);
    const badSettings = await apiFetchInPage(member.page, `/rooms/${roomId}/settings`, 'POST', { durationSeconds: 999 });

    const roomData = (dbStillAlive.data ?? {}) as Record<string, unknown>;
    const promptObj = roomData.prompt as Record<string, unknown> | null | undefined;
    let badDrawingStatus: number | null = null;
    if (promptObj && typeof promptObj.roundId === 'string') {
      const badDraw = await apiFetchInPage(member.page, `/rounds/${promptObj.roundId}/submission`, 'POST', {
        inputVersion: 1,
        strokes: [{ points: [{ x: 99, y: -5 }] }],
      });
      badDrawingStatus = badDraw.status;
    }

    // 2. Single SQLi login attempt (only 1 auth request to avoid tripping the 20/min IP rate limit)
    const sqliLogin = await apiFetchInPage(outsider.page, '/auth/login', 'POST', {
      email: "' OR '1'='1",
      password: "' OR '1'='1",
    });

    // 3. Private active-round drawing & hidden-geometry check
    const promptKeys = promptObj ? Object.keys(promptObj) : [];
    const forbiddenPromptKeys = ['edges', 'cubeEdges', 'target', 'hitTolerance', 'completionThreshold', 'strokes'];
    const leakedPromptKeys = promptKeys.filter((k) => forbiddenPromptKeys.includes(k));
    const hasStrokesInMembers = Array.isArray(roomData.members) &&
      (roomData.members as Array<Record<string, unknown>>).some((m) => 'strokes' in m || 'drawing' in m);

    // 4. Stats isolation check (non-friend outsider must get 403)
    const outsiderStatsStatus = (await apiFetchInPage(outsider.page, `/players/${memberAcct.id}/stats`)).status;

    // 5. Optional post-leave chat revocation check
    let chatRevocationAfterLeave: { leaveStatus: number; getMessagesStatus: number; postMessageStatus: number } | null = null;
    if (checkLeave) {
      const leaveRes = await apiFetchInPage(member.page, `/rooms/${roomId}/leave`, 'POST');
      await member.page.evaluate(() => localStorage.removeItem('cube-room'));
      const getMessagesStatus = (await apiFetchInPage(member.page, `/rooms/${roomId}/messages`)).status;
      const postMessageStatus = (await apiFetchInPage(member.page, `/rooms/${roomId}/messages`, 'POST', { text: 'after leave' })).status;
      chatRevocationAfterLeave = { leaveStatus: leaveRes.status, getMessagesStatus, postMessageStatus };
    }

    return {
      ok: true,
      roomId,
      member: memberAcct.label,
      validationBypass: {
        badLabelStatus: badLabel.status,
        badBioLenStatus: badBioLen.status,
        xssBioStatus: xssBio.status,
        xssBioStoredAsPlainText: readXssBio.data?.bio === '<img src=x onerror=alert(1)>',
        emptyChatStatus: emptyChat.status,
        longChatStatus: longChat.status,
        sqliChatStatus: sqliChat.status,
        dbStillAliveStatus: dbStillAlive.status,
        badSettingsStatus: badSettings.status,
        badDrawingStatus,
      },
      sqliLogin: { status: sqliLogin.status },
      privateDrawingCheck: {
        hasActivePrompt: Boolean(promptObj),
        hasReferenceEdges: Boolean(promptObj && 'referenceEdges' in promptObj),
        promptKeys,
        leakedPromptKeys,
        hasStrokesInMembers,
      },
      statsIsolation: { outsiderStatsStatus },
      chatRevocationAfterLeave,
    };
  }

  if (action === 'leave') {
    const session = await getSession(player);
    const targetRoom = roomId || (await session.page.evaluate(() => localStorage.getItem('cube-room') ?? ''));
    if (!targetRoom) return { ok: true, player, note: 'no room' };
    const res = await apiFetchInPage(session.page, `/rooms/${targetRoom}/leave`, 'POST');
    await session.page.evaluate(() => localStorage.removeItem('cube-room'));
    return { ok: res.ok, status: res.status, player, roomId: targetRoom };
  }

  throw new Error(`Unknown bot action: ${action}`);
}

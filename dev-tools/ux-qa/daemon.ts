import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium, type Browser, type CDPSession, type Page } from 'playwright';
import { drawOnCanvas, runBotAction, type BotLogEvent, type PlayerSession } from './bots.ts';

const PORT = Number(process.env.QA_DAEMON_PORT ?? 4176);
const BASE_URL = process.env.QA_BASE_URL ?? 'https://localhost:8443';
const QA_ROOT = process.env.QA_ROOT ?? path.resolve(import.meta.dir);
const RUNS_DIR = path.join(QA_ROOT, 'runs');

type FindingDiagnosis = {
  readonly classification: 'bug' | 'contract_violation' | 'ux_friction' | 'false_positive';
  readonly severity: 'critical' | 'high' | 'medium' | 'low';
  readonly rootCause: string;
  readonly files: readonly string[];
  readonly contractRef?: string;
  readonly suggestedFix: string;
  readonly diagnosedAt: string;
};

type Finding = {
  readonly id: string;
  readonly createdAt: string;
  readonly player: string;
  readonly url: string;
  readonly title: string;
  readonly reportedSeverity: string;
  readonly steps: string;
  readonly expected: string;
  readonly actual: string;
  readonly screenshots: readonly string[];
  readonly events: readonly BotLogEvent[];
  status: 'new' | 'confirmed' | 'wontfix' | 'fixed';
  notes: string;
  diagnosis?: FindingDiagnosis;
};

type RunMeta = {
  readonly runId: string;
  readonly startedAt: string;
  readonly baseUrl: string;
  readonly mission: string;
  readonly accounts: readonly { readonly player: string; readonly email: string; readonly password: string; readonly label: string }[];
};

let browser: Browser | null = null;
const sessions = new Map<string, PlayerSession>();
const cdpSessions = new Map<string, CDPSession>();
let activeRunId = '';
let screenshotSeq = 0;

type DevicePreset = {
  readonly viewport: { readonly width: number; readonly height: number };
  readonly deviceScaleFactor: number;
  readonly isMobile: boolean;
  readonly hasTouch: boolean;
  readonly userAgent?: string;
};

const DEVICE_PRESETS: Record<string, DevicePreset> = {
  desktop: { viewport: { width: 1280, height: 840 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
  'iphone-14': {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  },
  'iphone-se': {
    viewport: { width: 375, height: 667 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  },
  'small-android': {
    viewport: { width: 360, height: 740 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
  },
  'iphone-landscape': {
    viewport: { width: 844, height: 390 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  },
  'iphone-keyboard': {
    viewport: { width: 390, height: 480 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  },
};

async function getCdpSession(session: PlayerSession): Promise<CDPSession> {
  const existing = cdpSessions.get(session.name);
  if (existing && !session.page.isClosed()) return existing;
  const cdp = await session.context.newCDPSession(session.page);
  cdpSessions.set(session.name, cdp);
  return cdp;
}

function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}

function runDir(runId = activeRunId): string {
  if (!runId) throw new Error('No active run. Call `qa start` first.');
  return path.join(RUNS_DIR, runId);
}

function appendEvent(ev: BotLogEvent): void {
  if (!activeRunId) return;
  const file = path.join(runDir(), 'events.jsonl');
  fs.appendFileSync(file, `${JSON.stringify(ev)}\n`);
}

async function ensureBrowser(): Promise<Browser> {
  if (browser && browser.isConnected()) return browser;
  browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  return browser;
}

async function createSession(
  name: string,
  presetKey = 'desktop',
  preserve?: {
    readonly cookies: Awaited<ReturnType<PlayerSession['context']['cookies']>>;
    readonly prevUrl: string;
    readonly prev: PlayerSession;
  },
): Promise<PlayerSession> {
  const preset = DEVICE_PRESETS[presetKey] ?? DEVICE_PRESETS.desktop;
  const b = await ensureBrowser();
  const context = await b.newContext({
    ignoreHTTPSErrors: true,
    viewport: { width: preset.viewport.width, height: preset.viewport.height },
    deviceScaleFactor: preset.deviceScaleFactor,
    isMobile: preset.isMobile,
    hasTouch: preset.hasTouch,
    ...(preset.userAgent ? { userAgent: preset.userAgent } : {}),
  });
  if (preserve && preserve.cookies.length > 0) {
    await context.addCookies(preserve.cookies);
  }
  const page = await context.newPage();
  const events: BotLogEvent[] = preserve ? preserve.prev.events : [];
  const push = (kind: BotLogEvent['kind'], message: string) => {
    const ev: BotLogEvent = { ts: new Date().toISOString(), player: name, kind, message };
    events.push(ev);
    if (events.length > 200) events.shift();
    appendEvent(ev);
  };

  let lastIgnoredProfile401At = 0;

  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') {
      const text = msg.text();
      if (msg.type() === 'error' && text.includes('status of 401') && Date.now() - lastIgnoredProfile401At < 500) {
        return;
      }
      push('console', `[${msg.type()}] ${text.slice(0, 500)}`);
    }
  });
  page.on('pageerror', (err) => {
    push('pageerror', `${err.name}: ${err.message}`.slice(0, 500));
  });
  page.on('response', async (res) => {
    if (res.status() >= 400) {
      if (res.status() === 401 && res.request().method() === 'GET') {
        const pathname = new URL(res.url()).pathname;
        if (pathname === '/api/profile') {
          lastIgnoredProfile401At = Date.now();
          return;
        }
      }
      let snippet = '';
      try {
        snippet = (await res.text()).slice(0, 200);
      } catch {
        // ignore body read errors
      }
      push('http_error', `${res.request().method()} ${res.status()} ${res.url()} ${snippet}`.trim());
    }
  });
  page.on('websocket', (ws) => {
    push('ws', `OPEN ${ws.url()}`);
    ws.on('close', () => push('ws', `CLOSE ${ws.url()}`));
    ws.on('socketerror', (err) => push('ws', `ERROR ${ws.url()} ${err}`));
  });

  const session: PlayerSession = {
    name,
    context,
    page,
    events,
    ...(preserve?.prev.email ? { email: preserve.prev.email } : {}),
    ...(preserve?.prev.password ? { password: preserve.prev.password } : {}),
    ...(preserve?.prev.label ? { label: preserve.prev.label } : {}),
  };
  sessions.set(name, session);
  if (preserve && preserve.prevUrl && preserve.prevUrl !== 'about:blank') {
    await page.goto(preserve.prevUrl, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await page.waitForTimeout(300);
  }
  return session;
}

async function getSession(name: string): Promise<PlayerSession> {
  const existing = sessions.get(name);
  if (existing && !existing.page.isClosed()) return existing;
  return createSession(name, 'desktop');
}

async function takeCompactSnapshot(session: PlayerSession): Promise<Record<string, unknown>> {
  const { page } = session;
  const data = await page.evaluate(() => {
    document.querySelectorAll('[data-qa-ref]').forEach((el) => el.removeAttribute('data-qa-ref'));
    const isVisible = (el: Element): boolean => {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 1 && rect.height > 1;
    };

    const interactiveSelector = [
      'button',
      'a[href]',
      'input',
      'select',
      'textarea',
      '[role="button"]',
      'svg[aria-label]',
    ].join(',');

    const elements: string[] = [];
    let refCounter = 1;
    for (const el of Array.from(document.querySelectorAll(interactiveSelector))) {
      if (!isVisible(el)) continue;
      if (refCounter > 80) break;
      const ref = `e${refCounter++}`;
      el.setAttribute('data-qa-ref', ref);
      const tag = el.tagName.toLowerCase();
      const aria = el.getAttribute('aria-label') ?? '';
      const disabled = (el as HTMLButtonElement).disabled ? ' [disabled]' : '';
      if (tag === 'input' || tag === 'textarea') {
        const inp = el as HTMLInputElement;
        const type = inp.type ? ` type=${inp.type}` : '';
        const placeholder = inp.placeholder ? ` placeholder="${inp.placeholder}"` : '';
        const val = inp.type === 'password' ? (inp.value ? '***' : '') : inp.value.slice(0, 60);
        const label = aria || el.closest('label')?.textContent?.trim().slice(0, 40) || '';
        elements.push(`[${ref}] ${tag}${type} "${label}"${placeholder} value="${val}"${disabled}`);
      } else if (tag === 'select') {
        const sel = el as HTMLSelectElement;
        const opts = Array.from(sel.options).map((o) => `${o.value}:${o.text}`).join(',');
        elements.push(`[${ref}] select "${aria}" value="${sel.value}" options=[${opts}]${disabled}`);
      } else if (tag === 'svg') {
        const r = el.getBoundingClientRect();
        elements.push(`[${ref}] svg "${aria}" (${Math.round(r.width)}x${Math.round(r.height)})`);
      } else {
        const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
        elements.push(`[${ref}] ${tag} "${text || aria}"${disabled}`);
      }
    }

    const alerts = Array.from(document.querySelectorAll('[role="alert"], [role="status"], [role="timer"]'))
      .filter(isVisible)
      .map((el) => `[${el.getAttribute('role')}] ${(el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 140)}`);

    const headings = Array.from(document.querySelectorAll('h1, h2, h3'))
      .filter(isVisible)
      .map((el) => `${el.tagName.toLowerCase()}: ${(el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 80)}`);

    const bodyText = (document.body?.innerText ?? '')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{2,}/g, '\n')
      .trim()
      .slice(0, 1200);

    const activeEl = document.activeElement;
    let activeElement: Record<string, string> | null = null;
    if (activeEl && activeEl !== document.body && activeEl !== document.documentElement) {
      const st = window.getComputedStyle(activeEl);
      const text = (activeEl.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
      activeElement = {
        tag: activeEl.tagName.toLowerCase(),
        role: activeEl.getAttribute('role') ?? '',
        name: activeEl.getAttribute('aria-label') ?? text,
        outline: `${st.outlineWidth} ${st.outlineStyle} ${st.outlineColor}`,
        boxShadow: st.boxShadow,
      };
    }

    return {
      url: window.location.href,
      title: document.title,
      viewport: { width: window.innerWidth, height: window.innerHeight },
      headings,
      alerts,
      activeElement,
      elements,
      textPreview: bodyText,
    };
  });

  const recentErrors = session.events
    .filter((e) => e.kind === 'console' || e.kind === 'pageerror' || e.kind === 'http_error')
    .slice(-8);

  return {
    player: session.name,
    ...data,
    recentErrors,
  };
}

async function resolveLocator(page: Page, target: string) {
  if (/^e\d+$/.test(target)) {
    return page.locator(`[data-qa-ref="${target}"]`).first();
  }
  return page.locator(target).first();
}

async function takeScreenshot(session: PlayerSession, label: string): Promise<string> {
  const dir = path.join(runDir(), 'screenshots');
  ensureDir(dir);
  screenshotSeq += 1;
  const safeLabel = label.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 50) || 'shot';
  const filename = `${String(screenshotSeq).padStart(3, '0')}-${session.name}-${safeLabel}.png`;
  const fullPath = path.join(dir, filename);
  await session.page.screenshot({ path: fullPath, fullPage: true });
  return filename;
}

function readFindings(runId = activeRunId): Finding[] {
  const file = path.join(runDir(runId), 'findings.json');
  if (!fs.existsSync(file)) return [];
  return JSON.parse(fs.readFileSync(file, 'utf8')) as Finding[];
}

function writeFindings(findings: readonly Finding[], runId = activeRunId): void {
  const file = path.join(runDir(runId), 'findings.json');
  fs.writeFileSync(file, JSON.stringify(findings, null, 2));
}

async function resetSessions(): Promise<void> {
  for (const cdp of cdpSessions.values()) {
    await cdp.detach().catch(() => undefined);
  }
  cdpSessions.clear();
  for (const s of sessions.values()) {
    await s.context.close().catch(() => undefined);
  }
  sessions.clear();
}

async function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${PORT}`);
  const json = (data: unknown, status = 200) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data, null, 2));
  };

  try {
    if (req.method === 'GET' && url.pathname === '/health') {
      return json({ ok: true, activeRunId, players: [...sessions.keys()] });
    }

    const body = req.method === 'POST' ? await readJsonBody(req) : {};

      if (req.method === 'POST' && url.pathname === '/run/start') {
        await resetSessions();
        const now = new Date();
        const pad = (n: number) => String(n).padStart(2, '0');
        const runId =
          typeof body.runId === 'string' && body.runId
            ? body.runId
            : `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
        activeRunId = runId;
        screenshotSeq = 0;
        const dir = path.join(RUNS_DIR, runId);
        ensureDir(path.join(dir, 'screenshots'));

        const players = ['alice', 'bob', 'charlie', 'dave'];
        const meta: RunMeta = {
          runId,
          startedAt: now.toISOString(),
          baseUrl: BASE_URL,
          mission: typeof body.mission === 'string' ? body.mission : 'exploratory',
          accounts: players.map((p) => ({
            player: p,
            email: `qa-${runId}-${p}@qa.local`,
            password: `QaPass!${runId}`,
            label: `QA ${p[0].toUpperCase()}${p.slice(1)}`,
          })),
        };
        fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify(meta, null, 2));
        fs.writeFileSync(path.join(dir, 'findings.json'), '[]\n');
        fs.writeFileSync(path.join(dir, 'events.jsonl'), '');
        return json({ ok: true, meta });
      }

      if (req.method === 'POST' && url.pathname === '/action') {
        const player = String(body.player ?? 'alice');
        const cmd = String(body.cmd ?? '');
        const session = await getSession(player);

        if (cmd === 'goto') {
          const targetUrl = typeof body.url === 'string' && body.url ? body.url : BASE_URL;
          await session.page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 15000 });
          await session.page.waitForTimeout(300);
          return json(await takeCompactSnapshot(session));
        }

        if (cmd === 'snapshot') {
          return json(await takeCompactSnapshot(session));
        }

        if (cmd === 'click') {
          const loc = await resolveLocator(session.page, String(body.target ?? ''));
          await loc.click({ timeout: 8000 });
          await session.page.waitForTimeout(300);
          return json(await takeCompactSnapshot(session));
        }

        if (cmd === 'fill') {
          const loc = await resolveLocator(session.page, String(body.target ?? ''));
          await loc.fill(String(body.value ?? ''), { timeout: 8000 });
          return json({ ok: true, player, filled: body.target });
        }

        if (cmd === 'select') {
          const loc = await resolveLocator(session.page, String(body.target ?? ''));
          await loc.selectOption(String(body.value ?? ''), { timeout: 8000 });
          await session.page.waitForTimeout(300);
          return json(await takeCompactSnapshot(session));
        }

        if (cmd === 'press') {
          await session.page.keyboard.press(String(body.key ?? 'Enter'));
          await session.page.waitForTimeout(250);
          return json(await takeCompactSnapshot(session));
        }

        if (cmd === 'draw') {
          const spec = (body.strokes as string | readonly (readonly (readonly [number, number])[])[]) ?? 'cube-rough';
          const result = await drawOnCanvas(session.page, spec);
          return json({ ok: true, player, ...result });
        }

        if (cmd === 'reload') {
          await session.page.reload({ waitUntil: 'domcontentloaded', timeout: 15000 });
          await session.page.waitForTimeout(400);
          return json(await takeCompactSnapshot(session));
        }

        if (cmd === 'viewport') {
          const width = Number(body.width ?? 1280);
          const height = Number(body.height ?? 840);
          await session.page.setViewportSize({ width, height });
          await session.page.waitForTimeout(200);
          return json(await takeCompactSnapshot(session));
        }

        if (cmd === 'wait') {
          const ms = Math.min(15000, Math.max(50, Number(body.ms ?? 1000)));
          await session.page.waitForTimeout(ms);
          return json(await takeCompactSnapshot(session));
        }

        if (cmd === 'upload') {
          const loc = await resolveLocator(session.page, String(body.target ?? ''));
          await loc.setInputFiles(String(body.file ?? ''));
          await session.page.waitForTimeout(300);
          return json(await takeCompactSnapshot(session));
        }

        if (cmd === 'screenshot') {
          const filename = await takeScreenshot(session, String(body.label ?? 'view'));
          return json({
            ok: true,
            player,
            filename,
            path: path.join(runDir(), 'screenshots', filename),
          });
        }

        if (cmd === 'offline') {
          const offline = body.offline === true || body.offline === 'true';
          await session.context.setOffline(offline);
          await session.page.waitForTimeout(350);
          return json({ ok: true, player, offline, ...(await takeCompactSnapshot(session)) });
        }

        if (cmd === 'back') {
          await session.page.goBack({ waitUntil: 'domcontentloaded', timeout: 8000 }).catch(() => undefined);
          await session.page.waitForTimeout(300);
          return json(await takeCompactSnapshot(session));
        }

        if (cmd === 'forward') {
          await session.page.goForward({ waitUntil: 'domcontentloaded', timeout: 8000 }).catch(() => undefined);
          await session.page.waitForTimeout(300);
          return json(await takeCompactSnapshot(session));
        }

        if (cmd === 'cookies') {
          const cookies = await session.context.cookies();
          return json({
            ok: true,
            player,
            cookies: cookies.map((c) => ({
              name: c.name,
              httpOnly: c.httpOnly,
              secure: c.secure,
              sameSite: c.sameSite,
              path: c.path,
            })),
          });
        }

        if (cmd === 'logs') {
          const limit = Number(body.limit ?? 30);
          return json({ ok: true, player, events: session.events.slice(-limit) });
        }

        if (cmd === 'aria-snapshot') {
          const ariaTree = await session.page.locator('body').ariaSnapshot();
          const meta = await session.page.evaluate(() => {
            const activeEl = document.activeElement;
            let activeElement: Record<string, string> | null = null;
            if (activeEl && activeEl !== document.body && activeEl !== document.documentElement) {
              const st = window.getComputedStyle(activeEl);
              const text = (activeEl.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
              activeElement = {
                tag: activeEl.tagName.toLowerCase(),
                role: activeEl.getAttribute('role') ?? '',
                name: activeEl.getAttribute('aria-label') ?? text,
                outline: `${st.outlineWidth} ${st.outlineStyle} ${st.outlineColor}`,
                boxShadow: st.boxShadow,
              };
            }
            return {
              title: document.title,
              lang: document.documentElement.getAttribute('lang') ?? '',
              activeElement,
            };
          });
          return json({
            ok: true,
            player,
            url: session.page.url(),
            ...meta,
            ariaTree: ariaTree.slice(0, 14000),
            truncated: ariaTree.length > 14000,
          });
        }

        if (cmd === 'vision') {
          const VALID_VISION = new Set([
            'none',
            'deuteranopia',
            'protanopia',
            'tritanopia',
            'achromatopsia',
            'blurredVision',
            'reducedContrast',
          ]);
          const visionType = String(body.type ?? 'none');
          if (!VALID_VISION.has(visionType)) {
            return json({ ok: false, error: `Invalid vision type: ${visionType}` }, 400);
          }
          const cdp = await getCdpSession(session);
          await cdp.send('Emulation.setEmulatedVisionDeficiency', {
            type: visionType as
              | 'none'
              | 'deuteranopia'
              | 'protanopia'
              | 'tritanopia'
              | 'achromatopsia'
              | 'blurredVision'
              | 'reducedContrast',
          });
          await session.page.waitForTimeout(150);
          return json({ ok: true, player, vision: visionType });
        }

        if (cmd === 'media') {
          const opts: {
            reducedMotion?: 'reduce' | 'no-preference' | null;
            forcedColors?: 'active' | 'none' | null;
            contrast?: 'more' | 'no-preference' | null;
          } = {};
          if (body.reducedMotion === 'reduce' || body.reducedMotion === 'no-preference') {
            opts.reducedMotion = body.reducedMotion;
          } else if (body.reducedMotion !== undefined) {
            return json({ ok: false, error: `Invalid reducedMotion: ${String(body.reducedMotion)}` }, 400);
          }
          if (body.forcedColors === 'active' || body.forcedColors === 'none') {
            opts.forcedColors = body.forcedColors;
          } else if (body.forcedColors !== undefined) {
            return json({ ok: false, error: `Invalid forcedColors: ${String(body.forcedColors)}` }, 400);
          }
          if (body.contrast === 'more' || body.contrast === 'no-preference') {
            opts.contrast = body.contrast;
          } else if (body.contrast !== undefined) {
            return json({ ok: false, error: `Invalid contrast: ${String(body.contrast)}` }, 400);
          }
          await session.page.emulateMedia(opts);
          await session.page.waitForTimeout(200);
          return json({ ok: true, player, media: opts, ...(await takeCompactSnapshot(session)) });
        }

        if (cmd === 'a11y-audit') {
          const audit = await session.page.evaluate(() => {
            const isVisible = (el: Element): boolean => {
              const style = window.getComputedStyle(el);
              if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
              const rect = el.getBoundingClientRect();
              return rect.width > 0 && rect.height > 0;
            };

            const accessibleName = (el: Element): string => {
              const ariaLabel = el.getAttribute('aria-label')?.trim();
              if (ariaLabel) return ariaLabel;
              const labelledBy = el.getAttribute('aria-labelledby');
              if (labelledBy) {
                const joined = labelledBy
                  .split(/\s+/)
                  .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
                  .filter(Boolean)
                  .join(' ');
                if (joined) return joined;
              }
              if (el.id) {
                const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
                const lblText = lbl?.textContent?.replace(/\s+/g, ' ').trim();
                if (lblText) return lblText;
              }
              const wrappingLabel = el.closest('label')?.textContent?.replace(/\s+/g, ' ').trim();
              if (wrappingLabel) return wrappingLabel;
              const title = el.getAttribute('title')?.trim();
              if (title) return title;
              const imgAlt = el.querySelector('img[alt]')?.getAttribute('alt')?.trim();
              if (imgAlt) return imgAlt;
              if (el.tagName.toLowerCase() === 'input') {
                const inp = el as HTMLInputElement;
                if (['submit', 'button', 'reset'].includes(inp.type) && inp.value.trim()) return inp.value.trim();
                if (inp.placeholder?.trim()) return '';
              }
              return (el.textContent ?? '').replace(/\s+/g, ' ').trim();
            };

            const lang = document.documentElement.getAttribute('lang') ?? '';
            const title = document.title;

            const landmarks = {
              main: document.querySelectorAll('main, [role="main"]').length,
              nav: document.querySelectorAll('nav, [role="navigation"]').length,
              header: document.querySelectorAll('header, [role="banner"]').length,
              footer: document.querySelectorAll('footer, [role="contentinfo"]').length,
              aside: document.querySelectorAll('aside, [role="complementary"]').length,
              hasSkipLink: Boolean(document.querySelector('a[href^="#"]')),
            };

            const headings = Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6'))
              .filter(isVisible)
              .map((el) => ({
                level: Number(el.tagName[1]),
                text: (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 80),
              }));
            const headingIssues: string[] = [];
            const h1Count = headings.filter((h) => h.level === 1).length;
            if (h1Count === 0) headingIssues.push('Missing visible <h1>');
            if (h1Count > 1) headingIssues.push(`Multiple visible <h1> elements (${h1Count})`);
            for (let i = 1; i < headings.length; i++) {
              if (headings[i].level > headings[i - 1].level + 1) {
                headingIssues.push(
                  `Skipped heading level: h${headings[i - 1].level} -> h${headings[i].level} ("${headings[i].text}")`,
                );
              }
            }

            const liveRegions = Array.from(
              document.querySelectorAll('[role="alert"], [role="status"], [role="log"], [role="timer"], [aria-live]'),
            ).map((el) => ({
              tag: el.tagName.toLowerCase(),
              role: el.getAttribute('role') ?? '',
              ariaLive: el.getAttribute('aria-live') ?? '',
              text: (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 100),
            }));

            const interactiveSelector =
              'button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [tabindex]:not([tabindex="-1"])';
            const interactiveEls = Array.from(document.querySelectorAll(interactiveSelector)).filter(isVisible);

            const unlabeledControls: Array<{ tag: string; role: string; type: string; className: string }> = [];
            for (const el of interactiveEls) {
              if (unlabeledControls.length >= 25) break;
              if (!accessibleName(el)) {
                unlabeledControls.push({
                  tag: el.tagName.toLowerCase(),
                  role: el.getAttribute('role') ?? '',
                  type: el.getAttribute('type') ?? '',
                  className: (el.getAttribute('class') ?? '').slice(0, 80),
                });
              }
            }

            const nestedInteractive: Array<{ child: string; parent: string; parentRole: string; childName: string }> = [];
            for (const el of interactiveEls) {
              if (nestedInteractive.length >= 20) break;
              const parent = el.parentElement?.closest(
                'button, a[href], [role="button"], [role="img"]',
              );
              if (parent && parent !== el) {
                nestedInteractive.push({
                  child: el.tagName.toLowerCase(),
                  parent: parent.tagName.toLowerCase(),
                  parentRole: parent.getAttribute('role') ?? '',
                  childName: accessibleName(el).slice(0, 60),
                });
              }
            }

            const unlabeledMedia: Array<{ tag: string; role: string; className: string }> = [];
            for (const img of Array.from(document.querySelectorAll('img')).filter(isVisible)) {
              if (unlabeledMedia.length >= 20) break;
              if (!img.hasAttribute('alt')) {
                unlabeledMedia.push({
                  tag: 'img',
                  role: img.getAttribute('role') ?? '',
                  className: (img.getAttribute('class') ?? '').slice(0, 80),
                });
              }
            }
            for (const svg of Array.from(document.querySelectorAll('svg[role="img"]')).filter(isVisible)) {
              if (unlabeledMedia.length >= 20) break;
              if (svg.getAttribute('aria-hidden') === 'true') continue;
              if (!accessibleName(svg)) {
                unlabeledMedia.push({
                  tag: 'svg',
                  role: 'img',
                  className: (svg.getAttribute('class') ?? '').slice(0, 80),
                });
              }
            }

            const idCounts = new Map<string, number>();
            for (const el of Array.from(document.querySelectorAll('[id]'))) {
              if (!el.id) continue;
              idCounts.set(el.id, (idCounts.get(el.id) ?? 0) + 1);
            }
            const duplicateIds = Array.from(idCounts.entries())
              .filter(([, count]) => count > 1)
              .map(([id, count]) => `${id} (x${count})`);

            const smallTargets: Array<{ tag: string; name: string; width: number; height: number }> = [];
            for (const el of interactiveEls) {
              if (smallTargets.length >= 20) break;
              const r = el.getBoundingClientRect();
              if (r.width < 24 || r.height < 24) {
                smallTargets.push({
                  tag: el.tagName.toLowerCase(),
                  name: accessibleName(el).slice(0, 50),
                  width: Math.round(r.width * 10) / 10,
                  height: Math.round(r.height * 10) / 10,
                });
              }
            }

            const animSamples: Array<{ tag: string; className: string; animationName: string }> = [];
            let animCount = 0;
            for (const el of Array.from(document.querySelectorAll('*'))) {
              if (!isVisible(el)) continue;
              const st = window.getComputedStyle(el);
              if (st.animationName && st.animationName !== 'none' && st.animationPlayState === 'running') {
                animCount += 1;
                if (animSamples.length < 10) {
                  animSamples.push({
                    tag: el.tagName.toLowerCase(),
                    className: (el.getAttribute('class') ?? '').slice(0, 80),
                    animationName: st.animationName,
                  });
                }
              }
            }

            const activeEl = document.activeElement;
            let activeElement: Record<string, string> | null = null;
            if (activeEl && activeEl !== document.body && activeEl !== document.documentElement) {
              const st = window.getComputedStyle(activeEl);
              const text = (activeEl.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
              activeElement = {
                tag: activeEl.tagName.toLowerCase(),
                role: activeEl.getAttribute('role') ?? '',
                name: activeEl.getAttribute('aria-label') ?? text,
                outline: `${st.outlineWidth} ${st.outlineStyle} ${st.outlineColor}`,
                boxShadow: st.boxShadow,
              };
            }

            return {
              lang,
              title,
              landmarks,
              headings: { items: headings, issues: headingIssues },
              liveRegions,
              unlabeledControls,
              nestedInteractive,
              unlabeledMedia,
              duplicateIds,
              smallTargets,
              runningAnimations: { count: animCount, samples: animSamples },
              horizontalOverflow: {
                scrollWidth: document.documentElement.scrollWidth,
                clientWidth: document.documentElement.clientWidth,
                hasOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
              },
              activeElement,
            };
          });
          return json({ ok: true, player, url: session.page.url(), audit });
        }

        if (cmd === 'axe-audit') {
          const axePath = [
            process.env.NODE_PATH ? path.join(process.env.NODE_PATH, 'axe-core', 'axe.min.js') : '',
            process.env.USER ? `/goinfre/${process.env.USER}/transcendence-ux-qa/node_modules/axe-core/axe.min.js` : '',
            path.join(QA_ROOT, 'node_modules', 'axe-core', 'axe.min.js'),
          ].find((file) => file && fs.existsSync(file));
          if (!axePath) {
            return json({ ok: false, error: 'axe-core/axe.min.js not installed in runtime dir.' }, 500);
          }
          const loaded = await session.page.evaluate(() => Boolean((window as unknown as { axe?: unknown }).axe));
          if (!loaded) await session.page.addScriptTag({ path: axePath });
          const violations = await session.page.evaluate(async () => {
            const axe = (window as unknown as {
              axe: {
                run: (
                  ctx: Document,
                  opts: { runOnly: { type: string; values: readonly string[] } },
                ) => Promise<{
                  violations: Array<{
                    id: string;
                    impact: string | null;
                    help: string;
                    nodes: Array<{ target: string[]; failureSummary?: string }>;
                  }>;
                }>;
              };
            }).axe;
            const res = await axe.run(document, {
              runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] },
            });
            return res.violations.map((v) => ({
              id: v.id,
              impact: v.impact,
              help: v.help,
              nodeCount: v.nodes.length,
              samples: v.nodes.slice(0, 3).map((n) => ({
                target: n.target.map(String),
                failureSummary: n.failureSummary?.replace(/\s+/g, ' ').trim().slice(0, 180),
              })),
            }));
          });
          return json({ ok: true, player, url: session.page.url(), violationCount: violations.length, violations });
        }

        if (cmd === 'device') {
          const presetKey = String(body.preset ?? 'iphone-14');
          if (!Object.prototype.hasOwnProperty.call(DEVICE_PRESETS, presetKey)) {
            return json({ ok: false, error: `Invalid device preset: ${presetKey}` }, 400);
          }
          const existing = sessions.get(player);
          const preserve =
            existing && !existing.page.isClosed()
              ? {
                  cookies: await existing.context.cookies(),
                  prevUrl: existing.page.url(),
                  prev: existing,
                }
              : undefined;
          const existingCdp = cdpSessions.get(player);
          if (existingCdp) {
            await existingCdp.detach().catch(() => undefined);
            cdpSessions.delete(player);
          }
          if (existing) {
            await existing.context.close().catch(() => undefined);
            sessions.delete(player);
          }
          const nextSession = await createSession(player, presetKey, preserve);
          return json({ ok: true, player, device: presetKey, ...(await takeCompactSnapshot(nextSession)) });
        }

        if (cmd === 'touch-draw') {
          const selectors = [
            'svg[aria-label="Round drawing canvas"]',
            'svg[aria-label*="drawing" i]',
            'svg[role="img"]',
          ];
          let target = session.page.locator(selectors[0]).first();
          let usedSelector = selectors[0];
          for (const sel of selectors) {
            const loc = session.page.locator(sel).first();
            if (await loc.isVisible().catch(() => false)) {
              target = loc;
              usedSelector = sel;
              break;
            }
          }
          const box = await target.boundingBox();
          if (!box || box.width < 10 || box.height < 10) {
            return json({ ok: false, error: `Drawing canvas not visible or too small (${usedSelector})` }, 400);
          }
          const preMeta = await target.evaluate((el) => ({
            touchAction: window.getComputedStyle(el).touchAction,
            scrollYBefore: window.scrollY,
          }));
          const preset = String(body.strokes ?? 'cube-rough');
          let strokes: readonly (readonly (readonly [number, number])[])[];
          if (preset === 'dot') {
            strokes = [[[0.5, 0.5]]];
          } else if (preset === 'scribble') {
            strokes = [
              [[0.15, 0.2], [0.85, 0.25], [0.2, 0.75], [0.8, 0.8]],
              [[0.3, 0.15], [0.7, 0.85]],
            ];
          } else if (preset === 'vertical-drag') {
            strokes = [[[0.5, 0.2], [0.5, 0.85]]];
          } else {
            strokes = [
              [[0.32, 0.34], [0.66, 0.32]],
              [[0.66, 0.32], [0.68, 0.66]],
              [[0.32, 0.34], [0.34, 0.68]],
              [[0.34, 0.68], [0.68, 0.66]],
              [[0.32, 0.34], [0.46, 0.22], [0.78, 0.21], [0.66, 0.32]],
            ];
          }
          const cdp = await getCdpSession(session);
          for (const stroke of strokes) {
            if (stroke.length === 0) continue;
            const [sx, sy] = stroke[0];
            await cdp.send('Input.dispatchTouchEvent', {
              type: 'touchStart',
              touchPoints: [{ x: Math.round(box.x + sx * box.width), y: Math.round(box.y + sy * box.height) }],
            });
            for (let i = 1; i < stroke.length; i++) {
              const [prevX, prevY] = stroke[i - 1];
              const [px, py] = stroke[i];
              const steps = 6;
              for (let s = 1; s <= steps; s++) {
                const t = s / steps;
                const cx = prevX + (px - prevX) * t;
                const cy = prevY + (py - prevY) * t;
                await cdp.send('Input.dispatchTouchEvent', {
                  type: 'touchMove',
                  touchPoints: [{ x: Math.round(box.x + cx * box.width), y: Math.round(box.y + cy * box.height) }],
                });
              }
            }
            await cdp.send('Input.dispatchTouchEvent', {
              type: 'touchEnd',
              touchPoints: [],
            });
          }
          await session.page.waitForTimeout(150);
          const scrollYAfter = await session.page.evaluate(() => window.scrollY);
          return json({
            ok: true,
            player,
            drawn: strokes.length,
            selector: usedSelector,
            touchAction: preMeta.touchAction,
            scrollYBefore: preMeta.scrollYBefore,
            scrollYAfter,
            pageScrolledDuringDraw: Math.abs(scrollYAfter - preMeta.scrollYBefore) > 2,
          });
        }

        if (cmd === 'mobile-audit') {
          const audit = await session.page.evaluate(() => {
            const isVisible = (el: Element): boolean => {
              const style = window.getComputedStyle(el);
              if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
              const rect = el.getBoundingClientRect();
              return rect.width > 0 && rect.height > 0;
            };
            const labelOf = (el: Element): string => {
              const aria = el.getAttribute('aria-label')?.trim();
              if (aria) return aria;
              return (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 50);
            };
            const vw = window.innerWidth;
            const vh = window.innerHeight;
            const vpMeta = document.querySelector('meta[name="viewport"]')?.getAttribute('content') ?? '';
            const blocksZoom = /user-scalable\s*=\s*(no|0)/i.test(vpMeta) || /maximum-scale\s*=\s*1(\.0+)?(\b|,|\s|$)/i.test(vpMeta);

            const offendingElements: Array<{ tag: string; name: string; left: number; right: number }> = [];
            for (const el of Array.from(document.querySelectorAll('body *'))) {
              if (offendingElements.length >= 10) break;
              if (!isVisible(el)) continue;
              const r = el.getBoundingClientRect();
              if (r.right > vw + 1 || r.left < -1) {
                offendingElements.push({
                  tag: el.tagName.toLowerCase(),
                  name: labelOf(el).slice(0, 40),
                  left: Math.round(r.left),
                  right: Math.round(r.right),
                });
              }
            }

            const iosAutoZoomInputs: Array<{ tag: string; type: string; name: string; fontSizePx: number }> = [];
            for (const el of Array.from(
              document.querySelectorAll(
                'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]), select, textarea',
              ),
            )) {
              if (iosAutoZoomInputs.length >= 15) break;
              if (!isVisible(el)) continue;
              const fs = parseFloat(window.getComputedStyle(el).fontSize);
              if (Number.isFinite(fs) && fs < 16) {
                iosAutoZoomInputs.push({
                  tag: el.tagName.toLowerCase(),
                  type: el.getAttribute('type') ?? '',
                  name: labelOf(el) || el.getAttribute('placeholder')?.slice(0, 40) || '',
                  fontSizePx: Math.round(fs * 10) / 10,
                });
              }
            }

            const interactiveEls = Array.from(
              document.querySelectorAll(
                'button, a[href], input:not([type="hidden"]), select, textarea, [role="button"]',
              ),
            ).filter(isVisible);

            const smallTouchTargets: Array<{ tag: string; name: string; width: number; height: number }> = [];
            for (const el of interactiveEls) {
              if (smallTouchTargets.length >= 20) break;
              const r = el.getBoundingClientRect();
              if (r.width < 44 || r.height < 44) {
                smallTouchTargets.push({
                  tag: el.tagName.toLowerCase(),
                  name: labelOf(el),
                  width: Math.round(r.width * 10) / 10,
                  height: Math.round(r.height * 10) / 10,
                });
              }
            }

            const buttonsAndLinks = interactiveEls.filter((el) => {
              const t = el.tagName.toLowerCase();
              return t === 'button' || t === 'a' || el.getAttribute('role') === 'button';
            });
            const rects = buttonsAndLinks.map((el) => ({ el, r: el.getBoundingClientRect(), name: labelOf(el) }));
            const crowdedTargets: Array<{ a: string; b: string; gapPx: number; axis: string }> = [];
            for (let i = 0; i < rects.length && crowdedTargets.length < 15; i++) {
              for (let j = i + 1; j < rects.length && crowdedTargets.length < 15; j++) {
                const A = rects[i];
                const B = rects[j];
                if (A.el.contains(B.el) || B.el.contains(A.el)) continue;
                const overlapY = Math.min(A.r.bottom, B.r.bottom) - Math.max(A.r.top, B.r.top);
                const overlapX = Math.min(A.r.right, B.r.right) - Math.max(A.r.left, B.r.left);
                if (overlapY > 8) {
                  const gapX = Math.max(B.r.left - A.r.right, A.r.left - B.r.right);
                  if (gapX >= -2 && gapX < 8) {
                    crowdedTargets.push({ a: A.name, b: B.name, gapPx: Math.round(gapX * 10) / 10, axis: 'x' });
                  }
                } else if (overlapX > 8) {
                  const gapY = Math.max(B.r.top - A.r.bottom, A.r.top - B.r.bottom);
                  if (gapY >= -2 && gapY < 8) {
                    crowdedTargets.push({ a: A.name, b: B.name, gapPx: Math.round(gapY * 10) / 10, axis: 'y' });
                  }
                }
              }
            }

            const clippedText: Array<{ tag: string; text: string; scrollWidth: number; clientWidth: number }> = [];
            for (const el of Array.from(document.querySelectorAll('button, h1, h2, h3, span, label'))) {
              if (clippedText.length >= 15) break;
              if (!isVisible(el)) continue;
              const st = window.getComputedStyle(el);
              if (st.overflowX === 'hidden' && el.scrollWidth > el.clientWidth + 2) {
                clippedText.push({
                  tag: el.tagName.toLowerCase(),
                  text: (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 50),
                  scrollWidth: el.scrollWidth,
                  clientWidth: el.clientWidth,
                });
              }
            }

            const canvasEl =
              document.querySelector('svg[aria-label="Round drawing canvas"]') ??
              document.querySelector('svg[aria-label*="drawing" i]');
            let canvasMetrics: {
              width: number;
              height: number;
              top: number;
              bottom: number;
              fitsInViewport: boolean;
              touchAction: string;
            } | null = null;
            if (canvasEl && isVisible(canvasEl)) {
              const r = canvasEl.getBoundingClientRect();
              canvasMetrics = {
                width: Math.round(r.width),
                height: Math.round(r.height),
                top: Math.round(r.top),
                bottom: Math.round(r.bottom),
                fitsInViewport: r.top >= 0 && r.bottom <= vh,
                touchAction: window.getComputedStyle(canvasEl).touchAction,
              };
            }

            return {
              viewport: { innerWidth: vw, innerHeight: vh, devicePixelRatio: window.devicePixelRatio },
              viewportMeta: { content: vpMeta, blocksZoom },
              horizontalOverflow: {
                scrollWidth: document.documentElement.scrollWidth,
                clientWidth: document.documentElement.clientWidth,
                hasOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
                offendingElements,
              },
              iosAutoZoomInputs,
              smallTouchTargets,
              crowdedTargets,
              clippedText,
              canvasMetrics,
            };
          });
          return json({ ok: true, player, url: session.page.url(), audit });
        }

        return json({ ok: false, error: `Unknown action: ${cmd}` }, 400);
      }

      if (req.method === 'POST' && url.pathname === '/bot') {
        const result = await runBotAction(
          getSession,
          BASE_URL,
          activeRunId,
          String(body.action ?? ''),
          body,
        );
        return json(result);
      }

      if (req.method === 'POST' && url.pathname === '/finding') {
        const player = String(body.player ?? 'alice');
        const session = sessions.get(player);
        const shotsDir = path.join(runDir(), 'screenshots');
        const screenshots: string[] = [];

        const addExisting = (name: string) => {
          const base = path.basename(name.trim());
          if (!base || !base.endsWith('.png')) return;
          if (fs.existsSync(path.join(shotsDir, base)) && !screenshots.includes(base)) {
            screenshots.push(base);
          }
        };

        if (Array.isArray(body.screenshots)) {
          for (const item of body.screenshots) {
            if (typeof item === 'string') addExisting(item);
          }
        }

        // Also auto-attach any existing run screenshots referenced in steps/actual
        const combinedText = `${String(body.steps ?? '')} ${String(body.actual ?? '')}`;
        for (const match of combinedText.matchAll(/\b\d{3}-[a-zA-Z0-9._-]+\.png\b/g)) {
          addExisting(match[0]);
        }

        const shouldCapture = body.captureNow === true || screenshots.length === 0;
        if (shouldCapture && session && !session.page.isClosed()) {
          screenshots.push(await takeScreenshot(session, `finding-${String(body.title ?? 'issue').slice(0, 24)}`));
        }

        const findings = readFindings();
        const id = `F-${String(findings.length + 1).padStart(3, '0')}`;
        const finding: Finding = {
          id,
          createdAt: new Date().toISOString(),
          player,
          url: session && !session.page.isClosed() ? session.page.url() : BASE_URL,
          title: String(body.title ?? 'Untitled finding'),
          reportedSeverity: String(body.severity ?? 'medium'),
          steps: String(body.steps ?? ''),
          expected: String(body.expected ?? ''),
          actual: String(body.actual ?? ''),
          screenshots,
          events: session ? session.events.slice(-25) : [],
          status: 'new',
          notes: '',
        };
        findings.push(finding);
        writeFindings(findings);
        return json({ ok: true, finding });
      }

      if (req.method === 'POST' && url.pathname === '/stop') {
        await resetSessions();
        if (browser) await browser.close().catch(() => undefined);
        setTimeout(() => process.exit(0), 50);
        return json({ ok: true, stopped: true });
      }

      return json({ ok: false, error: 'Not found' }, 404);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return json({ ok: false, error: msg }, 500);
    }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`UX-QA Playwright daemon listening on http://127.0.0.1:${PORT}`);
});

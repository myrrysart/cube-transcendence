import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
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
let activeRunId = '';
let screenshotSeq = 0;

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

async function getSession(name: string): Promise<PlayerSession> {
  const existing = sessions.get(name);
  if (existing && !existing.page.isClosed()) return existing;
  const b = await ensureBrowser();
  const context = await b.newContext({
    ignoreHTTPSErrors: true,
    viewport: { width: 1280, height: 840 },
  });
  const page = await context.newPage();
  const events: BotLogEvent[] = [];
  const push = (kind: BotLogEvent['kind'], message: string) => {
    const ev: BotLogEvent = { ts: new Date().toISOString(), player: name, kind, message };
    events.push(ev);
    if (events.length > 200) events.shift();
    appendEvent(ev);
  };

  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') {
      push('console', `[${msg.type()}] ${msg.text().slice(0, 500)}`);
    }
  });
  page.on('pageerror', (err) => {
    push('pageerror', `${err.name}: ${err.message}`.slice(0, 500));
  });
  page.on('response', async (res) => {
    if (res.status() >= 400) {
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

  const session: PlayerSession = { name, context, page, events };
  sessions.set(name, session);
  return session;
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

    return {
      url: window.location.href,
      title: document.title,
      viewport: { width: window.innerWidth, height: window.innerHeight },
      headings,
      alerts,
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

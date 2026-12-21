import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { chromium, type Page } from 'playwright';

const BASE_URL = process.env.QA_BASE_URL ?? 'https://localhost:8443';
const QA_ROOT = process.env.QA_ROOT ?? path.resolve(import.meta.dir);
const RUNS_DIR = path.join(QA_ROOT, 'runs');

type AxeNode = { readonly target: readonly string[]; readonly failureSummary?: string };
type AxeViolation = {
  readonly id: string;
  readonly impact: string | null;
  readonly help: string;
  readonly nodeCount: number;
  readonly samples: readonly AxeNode[];
};

type LayoutAudit = {
  readonly viewport: { readonly width: number; readonly height: number };
  readonly horizontalOverflow: boolean;
  readonly overflowElements: readonly string[];
  readonly footerOverlaps: readonly string[];
  readonly siblingOverlaps: readonly string[];
  readonly clippedText: readonly string[];
  readonly smallTargets24: readonly string[];
  readonly smallTargets44: number;
  readonly iosAutoZoomInputs: readonly string[];
  readonly blocksZoom: boolean;
  readonly canvasMetrics: {
    readonly width: number;
    readonly height: number;
    readonly fitsInViewport: boolean;
    readonly touchAction: string;
  } | null;
};

type CvdAudit = {
  readonly lowContrastPairs: readonly string[];
  readonly strokeCollisions: readonly string[];
};

type ScreenReport = {
  readonly screen: string;
  readonly theme: string;
  readonly viewport: string;
  readonly url: string;
  readonly axeViolations: readonly AxeViolation[];
  readonly layout: LayoutAudit;
  readonly cvd: CvdAudit;
};

type LighthouseReport = {
  readonly url: string;
  readonly scores: {
    readonly performance: number | null;
    readonly accessibility: number | null;
    readonly bestPractices: number | null;
    readonly seo: number | null;
  };
  readonly metrics: {
    readonly fcpMs: number | null;
    readonly lcpMs: number | null;
    readonly cls: number | null;
    readonly tbtMs: number | null;
  };
  readonly failingAudits: readonly { readonly id: string; readonly title: string; readonly score: number | null }[];
};

function parseFlags(argv: readonly string[]): Record<string, string | boolean> {
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) {
      flags[key] = true;
    } else {
      flags[key] = next;
      i += 1;
    }
  }
  return flags;
}

function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close(() => (port ? resolve(port) : reject(new Error('Could not allocate debug port'))));
    });
    srv.on('error', reject);
  });
}

function resolveAxeScript(): string {
  const candidates = [
    process.env.NODE_PATH ? path.join(process.env.NODE_PATH, 'axe-core', 'axe.min.js') : '',
    process.env.USER ? `/goinfre/${process.env.USER}/transcendence-ux-qa/node_modules/axe-core/axe.min.js` : '',
    path.join(QA_ROOT, 'node_modules', 'axe-core', 'axe.min.js'),
  ].filter(Boolean);
  for (const file of candidates) {
    if (fs.existsSync(file)) return file;
  }
  throw new Error(`axe-core/axe.min.js not found. Checked: ${candidates.join(', ')}`);
}

async function runAxe(page: Page, axePath: string): Promise<readonly AxeViolation[]> {
  const alreadyLoaded = await page.evaluate(() => Boolean((window as unknown as { axe?: unknown }).axe));
  if (!alreadyLoaded) {
    await page.addScriptTag({ path: axePath });
  }
  return page.evaluate(async () => {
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
}

async function runLayoutAudit(page: Page): Promise<LayoutAudit> {
  return page.evaluate(() => {
    const isVisible = (el: Element): boolean => {
      const st = window.getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden' || st.opacity === '0') return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const labelOf = (el: Element): string => {
      const tag = el.tagName.toLowerCase();
      const id = el.id ? `#${el.id}` : '';
      const cls = typeof el.className === 'string' && el.className.trim()
        ? `.${el.className.trim().split(/\s+/).slice(0, 2).join('.')}`
        : '';
      const txt = (el.getAttribute('aria-label') ?? el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 28);
      return `${tag}${id}${cls}${txt ? `("${txt}")` : ''}`;
    };
    const overlaps = (a: DOMRect, b: DOMRect): boolean =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const vpMeta = document.querySelector('meta[name="viewport"]')?.getAttribute('content') ?? '';
    const blocksZoom = /user-scalable\s*=\s*(no|0)/i.test(vpMeta) || /maximum-scale\s*=\s*1(\.0+)?(\b|,|\s|$)/i.test(vpMeta);

    const overflowElements: string[] = [];
    for (const el of Array.from(document.querySelectorAll('body *'))) {
      if (overflowElements.length >= 10) break;
      if (!isVisible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.right > vw + 1 || r.left < -1) overflowElements.push(`${labelOf(el)} [${Math.round(r.left)}..${Math.round(r.right)}]`);
    }

    const interactive = Array.from(
      document.querySelectorAll('button, a[href], input:not([type="hidden"]), select, textarea, [role="button"]'),
    ).filter(isVisible);

    const footerEl = document.querySelector('.legal-footer');
    const footerOverlaps: string[] = [];
    if (footerEl && isVisible(footerEl)) {
      const fr = footerEl.getBoundingClientRect();
      for (const el of interactive) {
        if (footerEl.contains(el)) continue;
        if (overlaps(fr, el.getBoundingClientRect())) footerOverlaps.push(labelOf(el));
      }
    }

    const siblingOverlaps: string[] = [];
    const btns = interactive.filter((el) => {
      const t = el.tagName.toLowerCase();
      return t === 'button' || t === 'a' || el.getAttribute('role') === 'button';
    });
    for (let i = 0; i < btns.length && siblingOverlaps.length < 10; i++) {
      const ra = btns[i].getBoundingClientRect();
      for (let j = i + 1; j < btns.length && siblingOverlaps.length < 10; j++) {
        if (btns[i].contains(btns[j]) || btns[j].contains(btns[i])) continue;
        if (overlaps(ra, btns[j].getBoundingClientRect())) {
          siblingOverlaps.push(`${labelOf(btns[i])} <> ${labelOf(btns[j])}`);
        }
      }
    }

    const clippedText: string[] = [];
    for (const el of Array.from(document.querySelectorAll('button, h1, h2, h3, label'))) {
      if (clippedText.length >= 10) break;
      if (!isVisible(el)) continue;
      const st = window.getComputedStyle(el);
      if (st.overflowX === 'hidden' && el.scrollWidth > el.clientWidth + 2) {
        clippedText.push(`${labelOf(el)} (${el.scrollWidth}>${el.clientWidth})`);
      }
    }

    const smallTargets24: string[] = [];
    let smallTargets44 = 0;
    for (const el of interactive) {
      const r = el.getBoundingClientRect();
      if (r.width < 44 || r.height < 44) smallTargets44 += 1;
      if ((r.width < 24 || r.height < 24) && smallTargets24.length < 10) {
        smallTargets24.push(`${labelOf(el)} (${Math.round(r.width)}x${Math.round(r.height)})`);
      }
    }

    const iosAutoZoomInputs: string[] = [];
    for (const el of Array.from(
      document.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]), select, textarea'),
    ).filter(isVisible)) {
      const fs = parseFloat(window.getComputedStyle(el).fontSize);
      if (Number.isFinite(fs) && fs < 16 && iosAutoZoomInputs.length < 10) {
        iosAutoZoomInputs.push(`${labelOf(el)} (${fs}px)`);
      }
    }

    const canvasEl = document.querySelector('svg[aria-label="Round drawing canvas"]') ?? document.querySelector('svg[aria-label*="drawing" i]');
    let canvasMetrics: { width: number; height: number; fitsInViewport: boolean; touchAction: string } | null = null;
    if (canvasEl && isVisible(canvasEl)) {
      const r = canvasEl.getBoundingClientRect();
      canvasMetrics = {
        width: Math.round(r.width),
        height: Math.round(r.height),
        fitsInViewport: r.top >= 0 && r.bottom <= vh,
        touchAction: window.getComputedStyle(canvasEl).touchAction,
      };
    }

    return {
      viewport: { width: vw, height: vh },
      horizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      overflowElements,
      footerOverlaps,
      siblingOverlaps,
      clippedText,
      smallTargets24,
      smallTargets44,
      iosAutoZoomInputs,
      blocksZoom,
      canvasMetrics,
    };
  });
}

async function runCvdAudit(page: Page): Promise<CvdAudit> {
  return page.evaluate(() => {
    type Rgb = readonly [number, number, number];
    const parseColor = (str: string): Rgb | null => {
      const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
      if (str.startsWith('#')) {
        const h = str.slice(1);
        const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
        if (full.length >= 6) {
          return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
        }
      }
      return null;
    };
    const isTransparent = (str: string): boolean => str === 'transparent' || /rgba\(\d+,\s*\d+,\s*\d+,\s*0(\.0+)?\)/.test(str);
    const effectiveBg = (el: Element): Rgb => {
      let cur: Element | null = el;
      while (cur) {
        const bg = window.getComputedStyle(cur).backgroundColor;
        if (!isTransparent(bg)) {
          const parsed = parseColor(bg);
          if (parsed) return parsed;
        }
        cur = cur.parentElement;
      }
      return [255, 255, 255];
    };
    const lum = ([r, g, b]: Rgb): number => {
      const lin = (c: number) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    };
    const contrast = (a: Rgb, b: Rgb): number => {
      const l1 = lum(a);
      const l2 = lum(b);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };
    const dist = (a: Rgb, b: Rgb): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    // Viénot 1999 sRGB CVD simulation matrices
    const simCvd = ([r, g, b]: Rgb, mode: string): Rgb => {
      if (mode === 'deuteranopia') {
        return [
          0.625 * r + 0.375 * g,
          0.7 * r + 0.3 * g,
          0.3 * g + 0.7 * b,
        ];
      }
      if (mode === 'protanopia') {
        return [
          0.567 * r + 0.433 * g,
          0.558 * r + 0.442 * g,
          0.242 * g + 0.758 * b,
        ];
      }
      if (mode === 'tritanopia') {
        return [
          0.95 * r + 0.05 * g,
          0.433 * g + 0.567 * b,
          0.475 * g + 0.525 * b,
        ];
      }
      if (mode === 'achromatopsia') {
        const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        return [y, y, y];
      }
      return [r, g, b];
    };

    const lowContrastPairs: string[] = [];
    for (const el of Array.from(document.querySelectorAll('button, [role="alert"], .login-error, .import-error'))) {
      if (lowContrastPairs.length >= 12) break;
      const st = window.getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden' || st.opacity === '0') continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const fg = parseColor(st.color);
      if (!fg) continue;
      const bg = effectiveBg(el);
      const normalRatio = contrast(fg, bg);
      const achroRatio = contrast(simCvd(fg, 'achromatopsia'), simCvd(bg, 'achromatopsia'));
      const name = (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 26);
      if (normalRatio < 4.5 || achroRatio < 3.0) {
        lowContrastPairs.push(
          `${el.tagName.toLowerCase()}("${name}") normal=${normalRatio.toFixed(2)}:1 achro=${achroRatio.toFixed(2)}:1`,
        );
      }
    }

    const strokeCollisions: string[] = [];
    const comp = document.querySelector('svg.results-comparison-canvas');
    if (comp) {
      const seen = new Map<string, { color: Rgb; dashed: boolean }>();
      for (const el of Array.from(comp.querySelectorAll('polyline, line'))) {
        const st = window.getComputedStyle(el);
        const c = parseColor(el.getAttribute('stroke') ?? st.stroke);
        if (!c) continue;
        const dashed = Boolean(el.getAttribute('stroke-dasharray') && el.getAttribute('stroke-dasharray') !== 'none');
        const key = `${c.join(',')}|${dashed ? 'd' : 's'}`;
        if (!seen.has(key)) seen.set(key, { color: c, dashed });
      }
      const entries = Array.from(seen.entries());
      for (let i = 0; i < entries.length; i++) {
        for (let j = i + 1; j < entries.length; j++) {
          const [ka, va] = entries[i];
          const [kb, vb] = entries[j];
          if (va.dashed !== vb.dashed) continue;
          for (const mode of ['none', 'deuteranopia', 'protanopia', 'tritanopia', 'achromatopsia']) {
            const d = dist(simCvd(va.color, mode), simCvd(vb.color, mode));
            if (d < 28) {
              strokeCollisions.push(`${ka} vs ${kb} under ${mode} (dist=${Math.round(d)})`);
              break;
            }
          }
        }
      }
    }

    return { lowContrastPairs, strokeCollisions };
  });
}

async function runLighthouse(port: number, url: string): Promise<LighthouseReport> {
  const mod = await import('lighthouse');
  const lighthouseFn = (mod.default ?? mod) as (
    targetUrl: string,
    opts: Record<string, unknown>,
  ) => Promise<{
    lhr: {
      categories: Record<string, { score: number | null } | undefined>;
      audits: Record<string, { id: string; title: string; score: number | null; numericValue?: number } | undefined>;
    };
  }>;
  const res = await lighthouseFn(url, {
    port,
    output: 'json',
    logLevel: 'error',
    onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
    disableStorageReset: false,
  });
  const { categories, audits } = res.lhr;
  const pct = (v: number | null | undefined) => (typeof v === 'number' ? Math.round(v * 100) : null);
  const num = (id: string) => {
    const v = audits[id]?.numericValue;
    return typeof v === 'number' ? Math.round(v * 1000) / 1000 : null;
  };
  const failingAudits = Object.values(audits)
    .filter((a): a is NonNullable<typeof a> => Boolean(a && typeof a.score === 'number' && a.score < 0.9))
    .slice(0, 12)
    .map((a) => ({ id: a.id, title: a.title, score: a.score }));
  return {
    url,
    scores: {
      performance: pct(categories.performance?.score),
      accessibility: pct(categories.accessibility?.score),
      bestPractices: pct(categories['best-practices']?.score),
      seo: pct(categories.seo?.score),
    },
    metrics: {
      fcpMs: num('first-contentful-paint'),
      lcpMs: num('largest-contentful-paint'),
      cls: num('cumulative-layout-shift'),
      tbtMs: num('total-blocking-time'),
    },
    failingAudits,
  };
}

async function apiInPage<T>(page: Page, apiPath: string, method = 'GET', body?: unknown): Promise<{ ok: boolean; status: number; data: T }> {
  return page.evaluate(
    async ({ apiPath, method, body }) => {
      const res = await fetch(`/api${apiPath}`, {
        method,
        credentials: 'include',
        headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const text = await res.text();
      return { ok: res.ok, status: res.status, data: (text ? JSON.parse(text) : null) as T };
    },
    { apiPath, method, body },
  );
}

async function main(): Promise<void> {
  const flags = parseFlags(process.argv.slice(2));
  const useLighthouse = flags.lighthouse === true;
  const saveRun = flags['save-run'] === true;
  const themes = typeof flags.themes === 'string' ? flags.themes.split(',').filter(Boolean) : ['gta', 'default'];
  const viewports = typeof flags.viewports === 'string' ? flags.viewports.split(',').filter(Boolean) : ['desktop', 'iphone-14'];
  const axePath = resolveAxeScript();
  const debugPort = await findFreePort();
  const runId = `audit-${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}`;

  const browser = await chromium.launch({
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--ignore-certificate-errors',
      `--remote-debugging-port=${debugPort}`,
    ],
  });

  const screens: ScreenReport[] = [];
  const lighthouseReports: LighthouseReport[] = [];
  const securityChecks: Record<string, unknown> = {};

  try {
    // 1. Cold routes + Lighthouse (optional)
    const coldCtx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 840 } });
    const coldPage = await coldCtx.newPage();

    for (const route of ['/', '/privacy', '/terms', '/does-not-exist-404']) {
      await coldPage.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle', timeout: 20000 });
      await coldPage.waitForTimeout(300);
      if (route === '/does-not-exist-404') {
        const text = await coldPage.locator('main').innerText().catch(() => '');
        securityChecks.notFoundPageRenders = text.includes('404') && text.toLowerCase().includes('circle');
      }
      const theme = route === '/' ? 'gta' : 'default';
      if (route === '/') await coldPage.evaluate(() => localStorage.setItem('cube-arena-theme', 'gta'));
      screens.push({
        screen: `cold:${route}`,
        theme,
        viewport: 'desktop',
        url: coldPage.url(),
        axeViolations: await runAxe(coldPage, axePath),
        layout: await runLayoutAudit(coldPage),
        cvd: await runCvdAudit(coldPage),
      });
    }
    await coldCtx.close();

    if (useLighthouse) {
      for (const route of ['/', '/privacy', '/terms']) {
        lighthouseReports.push(await runLighthouse(debugPort, `${BASE_URL}${route}`));
      }
    }

    // 2. Authenticated Lobby → Round → Results → Profile across themes & viewports
    const aliceCtx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 840 } });
    const bobCtx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 840 } });
    const alice = await aliceCtx.newPage();
    const bob = await bobCtx.newPage();

    const suffix = Date.now().toString(36);
    const pass = `QaPass!${suffix}`;
    await alice.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 20000 });
    await bob.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 20000 });

    const aSignup = await apiInPage<{ id: string }>(alice, '/auth/signup', 'POST', {
      email: `qa-audit-a-${suffix}@qa.local`,
      password: pass,
      label: 'QA Audit Alice',
    });
    const bSignup = await apiInPage<{ id: string }>(bob, '/auth/signup', 'POST', {
      email: `qa-audit-b-${suffix}@qa.local`,
      password: pass,
      label: 'QA Audit Bob',
    });
    if (!aSignup.ok || !bSignup.ok) {
      throw new Error(`Disposable signup failed: alice=${aSignup.status}, bob=${bSignup.status}`);
    }

    const roomRes = await apiInPage<{ roomId: string }>(alice, '/rooms', 'POST');
    if (!roomRes.ok) throw new Error(`Create room failed: ${roomRes.status}`);
    const roomId = roomRes.data.roomId;
    await alice.evaluate((id) => localStorage.setItem('cube-room', id), roomId);
    await apiInPage(bob, `/rooms/${roomId}/join`, 'POST');
    await apiInPage(alice, `/rooms/${roomId}/settings`, 'POST', { durationSeconds: null, closeRule: 'last_submission' });
    await apiInPage(alice, `/rooms/${roomId}/ready`, 'POST', { ready: true });
    await apiInPage(bob, `/rooms/${roomId}/ready`, 'POST', { ready: true });

    await alice.reload({ waitUntil: 'networkidle', timeout: 20000 });
    await alice.waitForTimeout(600);

    const vpSize = (key: string) =>
      key === 'iphone-14' ? { width: 390, height: 844 } : key === 'iphone-se' ? { width: 375, height: 667 } : { width: 1280, height: 840 };

    const captureState = async (screen: string) => {
      for (const theme of themes) {
        await alice.evaluate((th) => {
          document.documentElement.setAttribute('data-theme', th);
          localStorage.setItem('cube-arena-theme', th);
        }, theme);
        for (const vp of viewports) {
          await alice.setViewportSize(vpSize(vp));
          await alice.waitForTimeout(150);
          screens.push({
            screen,
            theme,
            viewport: vp,
            url: alice.url(),
            axeViolations: await runAxe(alice, axePath),
            layout: await runLayoutAudit(alice),
            cvd: await runCvdAudit(alice),
          });
        }
      }
      await alice.setViewportSize({ width: 1280, height: 840 });
    };

    await captureState('lobby');

    const startRes = await apiInPage<{ prompt?: Record<string, unknown> }>(alice, `/rooms/${roomId}/start`, 'POST');
    if (startRes.ok && startRes.data.prompt) {
      securityChecks.roundPromptLeaksCubeEdges = 'cubeEdges' in startRes.data.prompt;
      const roundId = String(startRes.data.prompt.roundId ?? '');
      await alice.waitForTimeout(1200);
      await captureState('round');

      const strokes = [
        { points: [{ x: 0.3, y: 0.3 }, { x: 0.7, y: 0.3 }] },
        { points: [{ x: 0.7, y: 0.3 }, { x: 0.7, y: 0.7 }] },
      ];
      await apiInPage(alice, `/rounds/${roundId}/submission`, 'POST', { inputVersion: 1, strokes });
      await apiInPage(bob, `/rounds/${roundId}/submission`, 'POST', { inputVersion: 1, strokes: [{ points: [{ x: 0.25, y: 0.5 }, { x: 0.75, y: 0.5 }] }] });
      await alice.waitForTimeout(2500);
      await captureState('results');
    } else {
      securityChecks.roundStartStatus = startRes.status;
    }

    await aliceCtx.close();
    await bobCtx.close();
  } finally {
    await browser.close().catch(() => undefined);
  }

  const totalAxeViolations = screens.reduce((sum, s) => sum + s.axeViolations.length, 0);
  const report = {
    runId,
    baseUrl: BASE_URL,
    auditedAt: new Date().toISOString(),
    securityChecks,
    summary: {
      screensAudited: screens.length,
      totalAxeViolationGroups: totalAxeViolations,
      overflowScreens: screens.filter((s) => s.layout.horizontalOverflow).map((s) => `${s.screen}/${s.theme}/${s.viewport}`),
      footerOverlapScreens: screens.filter((s) => s.layout.footerOverlaps.length > 0).map((s) => `${s.screen}/${s.theme}/${s.viewport}`),
      cvdStrokeCollisionScreens: screens.filter((s) => s.cvd.strokeCollisions.length > 0).map((s) => `${s.screen}/${s.theme}/${s.viewport}`),
    },
    lighthouse: lighthouseReports,
    screens,
  };

  if (saveRun) {
    const dir = path.join(RUNS_DIR, runId);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'audit-report.json'), JSON.stringify(report, null, 2));
  }

  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});

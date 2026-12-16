import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {
  SAFE_SEGMENT,
  VALID_AI_PRIORITIES,
  VALID_OUTCOMES,
  VALID_ROUTES,
  createOrStageTatrTask,
  formatQueueMarkdown,
  loadAllFindings,
  loadRunFindings,
  normalizeFinding,
  parseTagsRegistry,
  saveRunFindings,
  sortQueueFindings,
  type AiPriority,
  type Annotation,
  type DecisionOutcome,
  type HumanRoute,
} from './human-pass.ts';

const PORT = Number(process.env.QA_DASHBOARD_PORT ?? 4177);
const QA_ROOT = process.env.QA_ROOT ?? path.resolve(import.meta.dir);
const REPO_ROOT = process.env.QA_REPO_ROOT ?? path.resolve(QA_ROOT, '../..');
const RUNS_DIR = path.join(QA_ROOT, 'runs');

function clamp01(v: unknown, fallback = 0): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(1, n));
}

function sanitizeAnnotations(raw: unknown): Annotation[] | null {
  if (!Array.isArray(raw)) return null;
  const out: Annotation[] = [];
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) continue;
    const obj = item as Record<string, unknown>;
    const kind = obj.kind;
    if (kind !== 'box' && kind !== 'circle' && kind !== 'arrow') continue;
    const screenshot = typeof obj.screenshot === 'string' && SAFE_SEGMENT.test(obj.screenshot) ? obj.screenshot : '';
    if (!screenshot) continue;
    const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 40) : `A-${out.length + 1}`;
    const color = typeof obj.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(obj.color) ? obj.color : '#ff3b8d';
    const label = typeof obj.label === 'string' ? obj.label.slice(0, 80) : undefined;
    const base = { id, screenshot, kind, x: clamp01(obj.x, 0.1), y: clamp01(obj.y, 0.1), color, ...(label ? { label } : {}) };
    if (kind === 'arrow') {
      out.push({ ...base, x2: clamp01(obj.x2, 0.3), y2: clamp01(obj.y2, 0.3) });
    } else {
      out.push({ ...base, w: clamp01(obj.w, 0.15), h: clamp01(obj.h, 0.1) });
    }
  }
  return out;
}

function listRuns() {
  if (!fs.existsSync(RUNS_DIR)) return [];
  return fs
    .readdirSync(RUNS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && SAFE_SEGMENT.test(d.name))
    .map((d) => {
      const dir = path.join(RUNS_DIR, d.name);
      const metaPath = path.join(dir, 'meta.json');
      const meta = fs.existsSync(metaPath)
        ? (JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Record<string, unknown>)
        : { runId: d.name, mission: 'unknown', startedAt: '' };
      const findings = loadRunFindings(RUNS_DIR, d.name);
      return {
        runId: d.name,
        mission: String(meta.mission ?? 'exploratory'),
        startedAt: String(meta.startedAt ?? ''),
        total: findings.length,
        diagnosed: findings.filter((f) => Boolean(f.diagnosis)).length,
        untriaged: findings.filter((f) => f.route === 'untriaged').length,
        aiFix: findings.filter((f) => f.route === 'ai_fix').length,
        humanDecision: findings.filter((f) => f.route === 'human_decision').length,
        decided: findings.filter((f) => f.route === 'decided').length,
        done: findings.filter((f) => f.route === 'done').length,
        hasDockerLogs: fs.existsSync(path.join(dir, 'docker-logs.txt')),
      };
    })
    .sort((a, b) => b.runId.localeCompare(a.runId));
}

function getRunDetail(runId: string) {
  if (!SAFE_SEGMENT.test(runId)) return null;
  const dir = path.join(RUNS_DIR, runId);
  if (!fs.existsSync(dir)) return null;
  const metaPath = path.join(dir, 'meta.json');
  const shotsDir = path.join(dir, 'screenshots');
  const meta = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, 'utf8')) : { runId };
  const mission = String(meta.mission ?? 'exploratory');
  const startedAt = String(meta.startedAt ?? '');
  const findings = loadRunFindings(RUNS_DIR, runId).map((f) => ({ ...f, runId, mission, startedAt }));
  const screenshots = fs.existsSync(shotsDir)
    ? fs.readdirSync(shotsDir).filter((f) => f.endsWith('.png')).sort()
    : [];
  const hasDockerLogs = fs.existsSync(path.join(dir, 'docker-logs.txt'));
  return { meta, findings, screenshots, hasDockerLogs };
}

const HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>CubeArena Bug Studio — UX-QA Dashboard</title>
<style>
  :root {
    --bg: #0b0f19; --panel: #111827; --raised: #172033; --border: #263248;
    --text: #e5e7eb; --muted: #94a3b8; --accent: #f43f8e; --cyan: #38bdf8;
    --green: #4ade80; --amber: #fbbf24; --red: #f87171; --purple: #c084fc;
  }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; background: var(--bg); color: var(--text); display: grid; grid-template-columns: 290px 1fr; min-height: 100vh; }
  aside { border-right: 1px solid var(--border); background: var(--panel); padding: 16px; display: flex; flex-direction: column; gap: 12px; }
  aside h1 { font-size: 16px; margin: 0; letter-spacing: .04em; color: var(--cyan); }
  aside small { color: var(--muted); font-size: 12px; }
  .run-list { display: flex; flex-direction: column; gap: 8px; overflow-y: auto; }
  .run-item { text-align: left; background: var(--raised); border: 1px solid var(--border); border-radius: 8px; padding: 10px 12px; color: var(--text); cursor: pointer; transition: border-color .15s; }
  .run-item:hover, .run-item.active { border-color: var(--cyan); background: rgba(56,189,248,.08); }
  .run-item.all-item { border-color: rgba(244,63,142,.45); background: rgba(244,63,142,.07); }
  .run-item.all-item.active { border-color: var(--accent); background: rgba(244,63,142,.16); }
  .run-item strong { display: block; font-size: 13px; }
  .run-item span { font-size: 11px; color: var(--muted); }
  main { padding: 20px 24px; overflow-y: auto; max-width: 1460px; width: 100%; }
  header.topbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
  .stats { display: flex; flex-wrap: wrap; gap: 8px; }
  .chip { background: var(--panel); border: 1px solid var(--border); border-radius: 999px; padding: 5px 11px; font-size: 12px; color: var(--muted); }
  .chip b { color: var(--text); }
  .filters { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 16px; align-items: center; }
  .filter-select { background: var(--raised); color: var(--text); border: 1px solid var(--border); border-radius: 6px; padding: 5px 8px; font-size: 12px; }
  .btn { background: var(--raised); border: 1px solid var(--border); color: var(--text); border-radius: 6px; padding: 6px 11px; font-size: 12px; cursor: pointer; transition: border-color .12s, background .12s; }
  .btn:hover { border-color: var(--cyan); }
  .btn.active { background: rgba(56,189,248,.16); border-color: var(--cyan); color: var(--cyan); }
  .btn.primary { background: rgba(244,63,142,.18); border-color: var(--accent); color: #fda4cf; }
  .btn.route-ai.active { background: rgba(56,189,248,.2); border-color: var(--cyan); color: #bae6fd; }
  .btn.route-human.active { background: rgba(192,132,252,.22); border-color: var(--purple); color: #e9d5ff; }
  .btn.route-decided.active { background: rgba(251,191,36,.2); border-color: var(--amber); color: #fef08a; }
  .btn.route-done.active { background: rgba(74,222,128,.2); border-color: var(--green); color: #bbf7d0; }
  .btn.danger { background: rgba(248,113,113,.15); border-color: var(--red); color: var(--red); }
  .btn:disabled { opacity: .45; cursor: not-allowed; }
  .finding { background: var(--panel); border: 1px solid var(--border); border-radius: 10px; margin-bottom: 16px; overflow: hidden; }
  .finding-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 16px; background: var(--raised); border-bottom: 1px solid var(--border); }
  .finding-head h2 { margin: 0; font-size: 15px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .run-tag { font-size: 11px; font-weight: 600; color: var(--muted); background: #0e1422; border: 1px solid var(--border); border-radius: 6px; padding: 2px 7px; }
  .badge { font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; text-transform: uppercase; letter-spacing: .04em; }
  .b-bug, .b-critical, .b-high { background: rgba(248,113,113,.18); color: var(--red); }
  .b-contract_violation, .b-human_decision { background: rgba(192,132,252,.2); color: var(--purple); }
  .b-ux_friction, .b-medium, .b-ux, .b-decided { background: rgba(251,191,36,.18); color: var(--amber); }
  .b-false_positive, .b-low, .b-untriaged { background: rgba(148,163,184,.18); color: var(--muted); }
  .b-ai_fix { background: rgba(56,189,248,.2); color: var(--cyan); }
  .b-done { background: rgba(74,222,128,.2); color: var(--green); }
  .finding-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; padding: 16px; }
  @media (max-width: 960px) { body { grid-template-columns: 1fr; } .finding-grid { grid-template-columns: 1fr; } }
  .col h3 { margin: 0 0 10px; font-size: 12px; text-transform: uppercase; letter-spacing: .08em; color: var(--cyan); }
  .col.diag h3 { color: var(--accent); }
  .kv { margin-bottom: 10px; font-size: 13px; line-height: 1.45; }
  .kv label { display: block; font-size: 11px; color: var(--muted); text-transform: uppercase; margin-bottom: 4px; }
  .kv pre { margin: 4px 0 0; background: #090d16; border: 1px solid var(--border); border-radius: 6px; padding: 8px; font-size: 11px; overflow-x: auto; max-height: 180px; color: #cbd5e1; white-space: pre-wrap; }
  .shots { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 6px; align-items: flex-start; }
  .shot-card { position: relative; display: inline-block; width: 250px; border-radius: 8px; overflow: hidden; border: 1px solid var(--border); background: #090d16; cursor: pointer; transition: border-color .15s; }
  .shot-card:hover { border-color: var(--cyan); }
  .shot-stage { position: relative; display: block; width: 100%; line-height: 0; }
  .shot-stage img { width: 100%; height: auto; display: block; user-select: none; -webkit-user-drag: none; }
  .shot-stage svg.shot-overlay { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .ann-shape { animation: ann-ring-breathe 3s ease-in-out infinite; }
  .ann-arrow { animation: ann-arrow-pulse 2.4s ease-in-out infinite; }
  .ann-selected { animation: ann-march 1.1s linear infinite !important; }
  @keyframes ann-ring-breathe {
    0%, 100% { filter: drop-shadow(0 0 3px var(--ann-col)); }
    50% { filter: drop-shadow(0 0 8px var(--ann-col)); }
  }
  @keyframes ann-arrow-pulse {
    0%, 100% { opacity: 0.9; filter: drop-shadow(0 0 3px rgba(0,0,0,.85)) drop-shadow(0 0 4px var(--ann-col)); }
    50% { opacity: 1; filter: drop-shadow(0 0 4px rgba(0,0,0,.9)) drop-shadow(0 0 9px var(--ann-col)); }
  }
  @keyframes ann-march { to { stroke-dashoffset: -36; } }
  @media (prefers-reduced-motion: reduce) {
    .ann-shape, .ann-arrow, .ann-selected { animation: none !important; }
  }
  .shot-caption { padding: 5px 8px; font-size: 11px; color: var(--muted); display: flex; justify-content: space-between; align-items: center; gap: 6px; background: #0e1422; border-top: 1px solid var(--border); }
  .shot-caption span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  /* Human Pass Panel */
  .human-pass { padding: 14px 16px; border-top: 1px solid var(--border); background: #0d1321; display: flex; flex-direction: column; gap: 10px; }
  .hp-header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
  .hp-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .09em; color: var(--green); }
  .hp-routes { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .hp-context-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 10px; background: #121a2d; border: 1px solid var(--border); border-radius: 8px; font-size: 12px; }
  .hp-context-row label { color: var(--muted); font-size: 11px; text-transform: uppercase; letter-spacing: .05em; }
  .hp-tags-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  .tag-pill { display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 999px; font-size: 11px; background: rgba(56,189,248,.14); border: 1px solid rgba(56,189,248,.45); color: #bae6fd; }
  .tag-pill.custom { background: rgba(244,63,142,.14); border-color: rgba(244,63,142,.45); color: #fbcfe8; }
  .tag-pill button { background: none; border: none; color: inherit; cursor: pointer; padding: 0 2px; font-size: 13px; line-height: 1; }
  .tag-chip-add { padding: 2px 7px; border-radius: 999px; font-size: 11px; background: var(--raised); border: 1px dashed var(--border); color: var(--muted); cursor: pointer; }
  .tag-chip-add:hover { border-color: var(--cyan); color: var(--text); }
  .tag-input { background: var(--bg); color: var(--text); border: 1px solid var(--border); border-radius: 999px; padding: 3px 10px; font-size: 11px; width: 130px; }
  .hp-notes { width: 100%; background: var(--bg); color: var(--text); border: 1px solid var(--border); border-radius: 6px; padding: 8px 10px; font-size: 12.5px; line-height: 1.45; min-height: 54px; resize: vertical; }
  .hp-notes:focus { outline: none; border-color: var(--cyan); }
  .hp-saved { font-size: 11px; color: var(--green); opacity: .85; }
  .tatr-link { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 6px; background: rgba(74,222,128,.12); border: 1px solid rgba(74,222,128,.4); color: #bbf7d0; font-size: 11px; font-family: ui-monospace, monospace; }

  .empty { padding: 36px; text-align: center; color: var(--muted); border: 1px dashed var(--border); border-radius: 10px; }
  dialog { background: var(--panel); color: var(--text); border: 1px solid var(--border); border-radius: 10px; max-width: 95vw; max-height: 94vh; padding: 16px; }
  dialog::backdrop { background: rgba(0,0,0,.78); }
  dialog pre { max-width: 85vw; max-height: 70vh; overflow: auto; background: #090d16; padding: 12px; border-radius: 6px; font-size: 11.5px; white-space: pre-wrap; border: 1px solid var(--border); }
  .editor-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 10px; padding: 8px 10px; background: var(--raised); border: 1px solid var(--border); border-radius: 8px; }
  .swatch { width: 20px; height: 20px; border-radius: 999px; border: 2px solid transparent; cursor: pointer; padding: 0; }
  .swatch.active { border-color: #fff; transform: scale(1.12); }
  .editor-input { background: var(--bg); color: var(--text); border: 1px solid var(--border); border-radius: 6px; padding: 5px 8px; font-size: 12px; min-width: 170px; }
  .editor-wrap { max-height: 70vh; overflow: auto; border: 1px solid var(--border); border-radius: 8px; background: #05080f; display: flex; justify-content: center; align-items: flex-start; }
  .editor-stage { position: relative; display: inline-block; flex: 0 0 auto; line-height: 0; max-width: 100%; }
  .editor-stage img { max-width: 88vw; height: auto; display: block; user-select: none; -webkit-user-drag: none; }
  .editor-stage svg.editor-overlay { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none; }
  .ann-strip { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
  .ann-pill { display: inline-flex; align-items: center; gap: 6px; padding: 4px 8px; border-radius: 999px; font-size: 11px; background: var(--raised); border: 1px solid var(--border); cursor: pointer; }
  .ann-pill.active { border-color: var(--cyan); background: rgba(56,189,248,.14); }
  .ann-pill i { width: 8px; height: 8px; border-radius: 999px; display: inline-block; }
  .ann-pill button { background: none; border: none; color: var(--muted); cursor: pointer; padding: 0 2px; font-size: 13px; line-height: 1; }
  .ann-pill button:hover { color: var(--red); }
  .toast { position: fixed; bottom: 18px; right: 18px; background: #1e293b; border: 1px solid var(--cyan); color: var(--text); padding: 8px 14px; border-radius: 8px; font-size: 12px; display: none; z-index: 9999; }
</style>
</head>
<body>
<aside>
  <div>
    <h1>CUBE.ARENA BUG STUDIO</h1>
    <small>User Pass → Diagnosis Pass → Human Pass</small>
  </div>
  <button class="btn" id="refreshBtn">↻ Refresh</button>
  <div class="run-list" id="runList"></div>
</aside>
<main>
  <header class="topbar">
    <div>
      <h2 id="runTitle" style="margin:0;font-size:18px;">All Findings</h2>
      <small id="runSub" style="color:var(--muted)"></small>
    </div>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
      <button class="btn route-ai active" id="aiQueueBtn">🤖 AI Fix Queue (0)</button>
      <button class="btn route-human" id="decisionQueueBtn">🧑‍💻 Decisions (0)</button>
      <button class="btn active" id="toggleGlobalOverlaysBtn">👁 Overlays: ON</button>
      <button class="btn" id="galleryBtn" style="display:none">🖼 All Screenshots</button>
      <button class="btn" id="dockerLogsBtn" style="display:none">🐳 Docker Logs</button>
    </div>
  </header>
  <div class="stats" id="stats"></div>
  <div class="filters" id="filters" style="margin-top:12px;"></div>
  <div id="findings"></div>
</main>
<dialog id="modal">
  <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:10px;">
    <strong id="modalTitle"></strong>
    <button class="btn" onclick="closeModal()">Close (Esc)</button>
  </div>
  <div id="modalBody"></div>
</dialog>
<div class="toast" id="toast"></div>
<script>
const COLORS = ['#ff3b8d', '#fbbf24', '#38bdf8', '#4ade80', '#f87171'];
const ROUTE_META = {
  untriaged: { label: 'Untriaged', placeholder: 'Human pass notes — add context, constraints, or rationale before routing...' },
  ai_fix: { label: '🤖 AI-Fixable', placeholder: 'Instructions / constraints for the AI fix pass (e.g. "Use theme CSS variables, keep backend untouched")...' },
  human_decision: { label: '🧑‍💻 Human Decision', placeholder: 'Decision question & framing for the assigned teammate (included in the targeted tatr TASK.md)...' },
  decided: { label: '✔ Decided Outside', placeholder: 'Final decision made outside the dashboard & rationale (stored as the resolution record)...' },
  done: { label: '✅ Done', placeholder: 'Verification notes (commit hash, re-test run ID, or confirmation)...' },
};
const OUTCOME_LABELS = {
  accepted: 'Accepted as-is',
  fixed_elsewhere: 'Fixed elsewhere',
  wontfix: "Won't fix",
  duplicate: 'Duplicate',
  team_decided: 'Team decided',
};

let runs = [];
let allFindings = [];
let tagRegistry = { owners: [], kinds: [], areas: [], allCanonical: [] };
let viewMode = 'ALL'; // 'ALL' | runId
let currentRunDetail = null;
let routeFilter = 'all';
let classFilter = 'all';
let ownerFilter = 'all';
let tagFilter = 'all';
let showOverlays = true;
const imgDims = new Map();
const noteTimers = new Map();
let maskSeq = 0;

const ed = {
  open: false,
  runId: null,
  findingId: null,
  screenshot: null,
  mode: 'select',
  color: '#ff3b8d',
  selectedId: null,
  showOverlays: true,
  drag: null,
  natW: 1280,
  natH: 960,
};

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(window._t);
  window._t = setTimeout(() => { el.style.display = 'none'; }, 2400);
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function clamp01(v) { return Math.max(0, Math.min(1, v)); }

function activeFindingsList() {
  return viewMode === 'ALL' ? allFindings : (currentRunDetail?.findings || []);
}

function findItem(runId, findingId) {
  return allFindings.find(f => f.runId === runId && f.id === findingId)
    || currentRunDetail?.findings?.find(f => f.runId === runId && f.id === findingId);
}

function shotUrl(runId, name) {
  return '/api/runs/' + encodeURIComponent(runId) + '/screenshots/' + encodeURIComponent(name);
}

function renderAnnotationSvg(annotations, W, H, interactive, selectedId) {
  if (!annotations.length) return '';
  const scale = Math.max(W, H);
  const sw = Math.max(2.2, scale * 0.0028);
  const haloSw = sw * 2.1;
  const headLen = Math.max(12, scale * 0.018);
  const headW = headLen * 0.68;
  const fontSize = Math.max(12, Math.round(scale * 0.0135));
  const handleR = Math.max(6, scale * 0.0075);

  const cutouts = [];
  for (const a of annotations) {
    if (a.kind === 'box') {
      cutouts.push(\`<rect x="\${a.x * W}" y="\${a.y * H}" width="\${(a.w ?? 0.15) * W}" height="\${(a.h ?? 0.1) * H}" rx="\${sw * 2}" fill="#000" />\`);
    } else if (a.kind === 'circle') {
      cutouts.push(\`<ellipse cx="\${a.x * W}" cy="\${a.y * H}" rx="\${Math.max(8, (a.w ?? 0.08) * W)}" ry="\${Math.max(8, (a.h ?? 0.08) * H)}" fill="#000" />\`);
    }
  }

  let spotlightPrefix = '';
  if (cutouts.length) {
    const mid = 'spot-' + (++maskSeq);
    spotlightPrefix = \`
      <defs>
        <mask id="\${mid}">
          <rect x="0" y="0" width="\${W}" height="\${H}" fill="#fff" />
          \${cutouts.join('')}
        </mask>
      </defs>
      <rect x="0" y="0" width="\${W}" height="\${H}" fill="#05080f" fill-opacity="0.34" mask="url(#\${mid})" style="pointer-events:none" />
    \`;
  }

  const items = annotations.map((a) => {
    const col = a.color || '#ff3b8d';
    const isSel = interactive && a.id === selectedId;
    const cursor = interactive && ed.mode === 'select' ? 'move' : 'inherit';
    const pe = interactive ? 'all' : 'none';
    const hitFill = interactive ? 'rgba(0,0,0,0.001)' : 'none';
    let geom = '';
    let lx = 0, ly = 0;

    if (a.kind === 'box') {
      const x = a.x * W, y = a.y * H, w = (a.w ?? 0.15) * W, h = (a.h ?? 0.1) * H;
      const outPad = sw * 1.1;
      lx = x; ly = Math.max(fontSize + 8, y - 6);
      geom = \`
        <rect x="\${x - outPad}" y="\${y - outPad}" width="\${w + outPad * 2}" height="\${h + outPad * 2}" rx="\${sw * 2.6}"
          fill="none" stroke="\${col}" stroke-opacity="0.22" stroke-width="\${sw * 2.4}" style="pointer-events:none" />
        <rect x="\${x - sw * 0.45}" y="\${y - sw * 0.45}" width="\${w + sw * 0.9}" height="\${h + sw * 0.9}" rx="\${sw * 2.2}"
          fill="none" stroke="#05080f" stroke-opacity="0.72" stroke-width="\${sw * 1.7}" style="pointer-events:none" />
        <rect class="ann-shape \${isSel ? 'ann-selected' : ''}" data-ann-id="\${esc(a.id)}" data-part="body" x="\${x}" y="\${y}" width="\${w}" height="\${h}" rx="\${sw * 2}"
          fill="\${hitFill}" stroke="\${col}" stroke-opacity="0.95"
          stroke-width="\${isSel ? sw * 1.35 : sw}" \${isSel ? \`stroke-dasharray="\${sw * 3} \${sw * 1.5}"\` : ''}
          style="--ann-col:\${col};cursor:\${cursor};pointer-events:\${pe}" />
        \${isSel ? \`<circle data-ann-id="\${esc(a.id)}" data-part="br" cx="\${x + w}" cy="\${y + h}" r="\${handleR}" fill="#fff" stroke="\${col}" stroke-width="\${sw}" style="cursor:nwse-resize;pointer-events:all;filter:drop-shadow(0 1px 3px rgba(0,0,0,.9))" />\` : ''}
      \`;
    } else if (a.kind === 'circle') {
      const cx = a.x * W, cy = a.y * H, rx = Math.max(8, (a.w ?? 0.08) * W), ry = Math.max(8, (a.h ?? 0.08) * H);
      const outPad = sw * 1.1;
      lx = cx - rx; ly = Math.max(fontSize + 8, cy - ry - 6);
      geom = \`
        <ellipse cx="\${cx}" cy="\${cy}" rx="\${rx + outPad}" ry="\${ry + outPad}"
          fill="none" stroke="\${col}" stroke-opacity="0.22" stroke-width="\${sw * 2.4}" style="pointer-events:none" />
        <ellipse cx="\${cx}" cy="\${cy}" rx="\${rx + sw * 0.45}" ry="\${ry + sw * 0.45}"
          fill="none" stroke="#05080f" stroke-opacity="0.72" stroke-width="\${sw * 1.7}" style="pointer-events:none" />
        <ellipse class="ann-shape \${isSel ? 'ann-selected' : ''}" data-ann-id="\${esc(a.id)}" data-part="body" cx="\${cx}" cy="\${cy}" rx="\${rx}" ry="\${ry}"
          fill="\${hitFill}" stroke="\${col}" stroke-opacity="0.95"
          stroke-width="\${isSel ? sw * 1.35 : sw}" \${isSel ? \`stroke-dasharray="\${sw * 3} \${sw * 1.5}"\` : ''}
          style="--ann-col:\${col};cursor:\${cursor};pointer-events:\${pe}" />
        \${isSel ? \`<circle data-ann-id="\${esc(a.id)}" data-part="br" cx="\${cx + rx}" cy="\${cy + ry}" r="\${handleR}" fill="#fff" stroke="\${col}" stroke-width="\${sw}" style="cursor:nwse-resize;pointer-events:all;filter:drop-shadow(0 1px 3px rgba(0,0,0,.9))" />\` : ''}
      \`;
    } else if (a.kind === 'arrow') {
      const x1 = a.x * W, y1 = a.y * H, x2 = (a.x2 ?? (a.x + 0.12)) * W, y2 = (a.y2 ?? (a.y + 0.08)) * H;
      const dx = x2 - x1, dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      const px = -uy, py = ux;
      const tipBackX = x2 - ux * headLen, tipBackY = y2 - uy * headLen;
      const p1x = tipBackX + px * (headW / 2), p1y = tipBackY + py * (headW / 2);
      const p2x = tipBackX - px * (headW / 2), p2y = tipBackY - py * (headW / 2);
      lx = x1; ly = Math.max(fontSize + 8, y1 - 8);
      geom = \`
        <g class="ann-arrow" style="--ann-col:\${col}">
          <line x1="\${x1}" y1="\${y1}" x2="\${tipBackX}" y2="\${tipBackY}"
            stroke="#05080f" stroke-opacity="0.72" stroke-width="\${haloSw * 1.25}" stroke-linecap="round" style="pointer-events:none" />
          <polygon points="\${x2},\${y2} \${p1x},\${p1y} \${p2x},\${p2y}"
            fill="#05080f" stroke="#05080f" stroke-width="\${sw * 1.1}" stroke-linejoin="round" style="pointer-events:none" />
          <line data-ann-id="\${esc(a.id)}" data-part="body" x1="\${x1}" y1="\${y1}" x2="\${tipBackX}" y2="\${tipBackY}"
            stroke="\${col}" stroke-opacity="0.96" stroke-width="\${isSel ? sw * 1.45 : sw * 1.15}" stroke-linecap="round"
            style="cursor:\${cursor};pointer-events:\${pe}" />
          <polygon data-ann-id="\${esc(a.id)}" data-part="body" points="\${x2},\${y2} \${p1x},\${p1y} \${p2x},\${p2y}"
            fill="\${col}" fill-opacity="0.96" style="cursor:\${cursor};pointer-events:\${pe}" />
        </g>
        \${isSel ? \`
          <circle data-ann-id="\${esc(a.id)}" data-part="p1" cx="\${x1}" cy="\${y1}" r="\${handleR}" fill="#fff" stroke="\${col}" stroke-width="\${sw}" style="cursor:grab;pointer-events:all;filter:drop-shadow(0 1px 3px rgba(0,0,0,.9))" />
          <circle data-ann-id="\${esc(a.id)}" data-part="p2" cx="\${x2}" cy="\${y2}" r="\${handleR}" fill="#fff" stroke="\${col}" stroke-width="\${sw}" style="cursor:grab;pointer-events:all;filter:drop-shadow(0 1px 3px rgba(0,0,0,.9))" />
        \` : ''}
      \`;
    }

    let labelSvg = '';
    if (a.label) {
      const padX = fontSize * 0.55;
      const pillW = Math.min(W * 0.55, a.label.length * fontSize * 0.6 + padX * 2);
      const pillH = fontSize * 1.55;
      const clampedX = Math.max(4, Math.min(W - pillW - 4, lx));
      const clampedY = Math.max(4, Math.min(H - pillH - 4, ly - pillH + 4));
      labelSvg = \`
        <g style="pointer-events:none;filter:drop-shadow(0 3px 8px rgba(0,0,0,.88))">
          <rect x="\${clampedX}" y="\${clampedY}" width="\${pillW}" height="\${pillH}" rx="\${fontSize * 0.35}"
            fill="#090d16" fill-opacity="0.92" stroke="\${col}" stroke-opacity="0.95" stroke-width="\${Math.max(1.5, sw * 0.65)}" />
          <text x="\${clampedX + padX}" y="\${clampedY + fontSize * 1.12}" fill="#f8fafc" font-size="\${fontSize}" font-weight="700" font-family="ui-sans-serif, system-ui, sans-serif">\${esc(a.label)}</text>
        </g>\`;
    }
    return geom + labelSvg;
  });

  return spotlightPrefix + items.join('');
}

function onThumbLoad(img, runId, findingId, shotName) {
  const W = img.naturalWidth || 1280;
  const H = img.naturalHeight || 840;
  imgDims.set(runId + '/' + shotName, { W, H });
  const svg = img.parentElement.querySelector('svg.shot-overlay');
  if (!svg) return;
  svg.setAttribute('viewBox', \`0 0 \${W} \${H}\`);
  const f = findItem(runId, findingId);
  const anns = (f?.annotations || []).filter(a => a.screenshot === shotName);
  svg.innerHTML = showOverlays ? renderAnnotationSvg(anns, W, H, false, null) : '';
}

async function loadAll() {
  const [runsRes, allRes, tagsRes] = await Promise.all([
    fetch('/api/runs').then(r => r.json()),
    fetch('/api/findings').then(r => r.json()),
    fetch('/api/tags').then(r => r.json()),
  ]);
  runs = runsRes;
  allFindings = allRes;
  tagRegistry = tagsRes;
  renderSidebar();
  if (viewMode !== 'ALL' && !runs.some(r => r.runId === viewMode)) viewMode = 'ALL';
  if (viewMode === 'ALL') {
    currentRunDetail = null;
    renderView();
  } else {
    currentRunDetail = await (await fetch('/api/runs/' + encodeURIComponent(viewMode))).json();
    renderView();
  }
}

function renderSidebar() {
  const list = document.getElementById('runList');
  const aiCount = allFindings.filter(f => f.route === 'ai_fix').length;
  const decCount = allFindings.filter(f => f.route === 'human_decision').length;
  const untriagedCount = allFindings.filter(f => f.route === 'untriaged').length;
  document.getElementById('aiQueueBtn').textContent = \`🤖 AI Fix Queue (\${aiCount})\`;
  document.getElementById('decisionQueueBtn').textContent = \`🧑‍💻 Decisions (\${decCount})\`;

  const allCard = \`
    <button class="run-item all-item \${viewMode === 'ALL' ? 'active' : ''}" onclick="selectView('ALL')">
      <strong>🗂 All Findings (Cross-Run)</strong>
      <span>\${allFindings.length} total · \${untriagedCount} untriaged</span><br/>
      <span>🤖 \${aiCount} AI · 🧑‍💻 \${decCount} tatr</span>
    </button>\`;

  const runCards = runs.map(r => \`
    <button class="run-item \${viewMode === r.runId ? 'active' : ''}" onclick="selectView('\${esc(r.runId)}')">
      <strong>\${esc(r.mission)}</strong>
      <span>\${esc(r.runId)}</span><br/>
      <span>\${r.total} findings · \${r.untriaged} untriaged · 🤖\${r.aiFix} 🧑‍💻\${r.humanDecision}</span>
    </button>\`).join('');

  list.innerHTML = allCard + (runCards || '<div class="empty">No runs yet.</div>');
}

async function selectView(target) {
  viewMode = target;
  renderSidebar();
  if (target === 'ALL') {
    currentRunDetail = null;
    renderView();
  } else {
    currentRunDetail = await (await fetch('/api/runs/' + encodeURIComponent(target))).json();
    renderView();
  }
}

function renderView() {
  const items = activeFindingsList();
  if (viewMode === 'ALL') {
    document.getElementById('runTitle').textContent = 'All Findings — Cross-Run Human Pass';
    document.getElementById('runSub').textContent = \`\${runs.length} missions · \${items.length} findings across all runs\`;
    document.getElementById('dockerLogsBtn').style.display = 'none';
    document.getElementById('galleryBtn').style.display = 'none';
  } else if (currentRunDetail) {
    const { meta, screenshots, hasDockerLogs } = currentRunDetail;
    document.getElementById('runTitle').textContent = (meta.mission || 'QA Run') + ' — ' + meta.runId;
    document.getElementById('runSub').textContent = (meta.baseUrl || '') + ' · started ' + (meta.startedAt || '');
    document.getElementById('dockerLogsBtn').style.display = hasDockerLogs ? '' : 'none';
    document.getElementById('galleryBtn').style.display = screenshots.length ? '' : 'none';
  }

  const gBtn = document.getElementById('toggleGlobalOverlaysBtn');
  gBtn.textContent = showOverlays ? '👁 Overlays: ON' : '👁 Overlays: OFF';
  gBtn.classList.toggle('active', showOverlays);

  const count = (fn) => items.filter(fn).length;
  document.getElementById('stats').innerHTML = [
    ['Total', items.length],
    ['Untriaged', count(f => f.route === 'untriaged')],
    ['🤖 AI-Fixable', count(f => f.route === 'ai_fix')],
    ['🧑‍💻 Human Decision', count(f => f.route === 'human_decision')],
    ['✔ Decided Outside', count(f => f.route === 'decided')],
    ['✅ Done', count(f => f.route === 'done')],
  ].map(([k, v]) => \`<span class="chip">\${k}: <b>\${v}</b></span>\`).join('');

  const routeBtns = ['all', 'untriaged', 'ai_fix', 'human_decision', 'decided', 'done']
    .map(r => \`<button class="btn \${routeFilter===r?'active':''}" onclick="routeFilter='\${r}';renderView()">\${r === 'all' ? 'Route: all' : ROUTE_META[r].label}</button>\`)
    .join('');

  const classBtns = ['all', 'bug', 'contract_violation', 'ux_friction', 'false_positive']
    .map(c => \`<button class="btn \${classFilter===c?'active':''}" onclick="classFilter='\${c}';renderView()">\${c === 'all' ? 'Class: all' : c}</button>\`)
    .join('');

  const usedTags = Array.from(new Set(items.flatMap(f => f.tags || []))).sort();
  const ownerSelect = \`
    <select class="filter-select" onchange="ownerFilter=this.value;renderView()">
      <option value="all" \${ownerFilter==='all'?'selected':''}>Owner: all</option>
      \${tagRegistry.owners.map(o => \`<option value="\${esc(o.tag)}" \${ownerFilter===o.tag?'selected':''}>\${esc(o.tag)}</option>\`).join('')}
    </select>\`;
  const tagSelect = usedTags.length ? \`
    <select class="filter-select" onchange="tagFilter=this.value;renderView()">
      <option value="all" \${tagFilter==='all'?'selected':''}>Tag: all</option>
      \${usedTags.map(t => \`<option value="\${esc(t)}" \${tagFilter===t?'selected':''}>\${esc(t)}</option>\`).join('')}
    </select>\` : '';

  const delSelectedBtn = selectedFindings.size > 0
    ? \`<button class="btn danger" onclick="deleteSelectedFindings()">🗑 Delete Selected (\${selectedFindings.size})</button>\`
    : '';
  document.getElementById('filters').innerHTML = routeBtns + '<span style="width:8px"></span>' + classBtns + '<span style="width:8px"></span>' + ownerSelect + tagSelect + '<span style="width:8px"></span>' + delSelectedBtn;

  const filtered = items.filter(f => {
    if (routeFilter !== 'all' && f.route !== routeFilter) return false;
    if (classFilter !== 'all' && f.diagnosis?.classification !== classFilter) return false;
    if (ownerFilter !== 'all' && f.owner !== ownerFilter) return false;
    if (tagFilter !== 'all' && !(f.tags || []).includes(tagFilter)) return false;
    return true;
  });

  const container = document.getElementById('findings');
  if (!filtered.length) {
    container.innerHTML = '<div class="empty">No findings match the current filter.</div>';
    return;
  }

  const canonicalSet = new Set(tagRegistry.allCanonical || []);
  const quickTagOptions = [...(tagRegistry.kinds || []), ...(tagRegistry.areas || [])];

  container.innerHTML = filtered.map(f => {
    const d = f.diagnosis;
    const shots = f.screenshots || [];
    const key = f.runId + '__' + f.id;
    const route = f.route || 'untriaged';
    const eventsText = (f.events || []).map(e => \`[\${e.kind}] \${e.message}\`).join('\\n');

    let contextRow = '';
    if (route === 'ai_fix') {
      const prio = f.priority || 'normal';
      contextRow = \`<div class="hp-context-row">
        <label>AI Queue Priority</label>
        \${['high','normal','low'].map(p => \`<button class="btn \${prio===p?'active':''}" onclick="patchFinding('\${esc(f.runId)}','\${esc(f.id)}',{priority:'\${p}'})">\${p}</button>\`).join('')}
        <span style="color:var(--muted);margin-left:auto">Queued for <code>.scratch/ux-qa/qa queue --route ai_fix</code></span>
      </div>\`;
    } else if (route === 'human_decision') {
      const tatrPrio = f.tatrPriority || 60;
      const ownerOpts = \`<option value="">Unassigned</option>\` + (tagRegistry.owners || []).map(o =>
        \`<option value="\${esc(o.tag)}" \${f.owner===o.tag?'selected':''}>\${esc(o.tag)} (\${esc(o.description)})</option>\`
      ).join('');
      const tatrBadge = f.tatrHuid
        ? \`<span class="tatr-link">✓ tatr: \${esc(f.tatrHuid)}</span>\`
        : f.tatrExportPath
          ? \`<span class="tatr-link">📄 staged: \${esc(f.tatrExportPath)}</span>\`
          : '';
      contextRow = \`<div class="hp-context-row">
        <label>Owner</label>
        <select class="filter-select" onchange="patchFinding('\${esc(f.runId)}','\${esc(f.id)}',{owner:this.value})">\${ownerOpts}</select>
        <label>Priority</label>
        <select class="filter-select" onchange="patchFinding('\${esc(f.runId)}','\${esc(f.id)}',{tatrPriority:Number(this.value)})">
          \${[[80,'80 · Urgent'],[60,'60 · High'],[50,'50 · Normal'],[30,'30 · Low']].map(([v,lbl]) => \`<option value="\${v}" \${tatrPrio===v?'selected':''}>\${lbl}</option>\`).join('')}
        </select>
        <button class="btn primary" onclick="triggerTatr('\${esc(f.runId)}','\${esc(f.id)}')">\${f.tatrHuid || f.tatrExportPath ? '↻ Re-stage tatr' : '＋ Create tatr Task'}</button>
        \${tatrBadge}
      </div>\`;
    } else if (route === 'decided') {
      const curOut = f.decisionOutcome || 'team_decided';
      contextRow = \`<div class="hp-context-row">
        <label>Outcome</label>
        \${Object.entries(OUTCOME_LABELS).map(([k, lbl]) => \`<button class="btn \${curOut===k?'route-decided active':''}" onclick="patchFinding('\${esc(f.runId)}','\${esc(f.id)}',{decisionOutcome:'\${k}'})">\${esc(lbl)}</button>\`).join('')}
        \${f.decidedAt ? \`<span style="color:var(--muted);margin-left:auto">Decided \${esc(f.decidedAt.slice(0,16).replace('T',' '))}</span>\` : ''}
      </div>\`;
    }

    const activeTags = f.tags || [];
    const availableQuick = quickTagOptions.filter(t => !activeTags.includes(t.tag));

    return \`<article class="finding">
      <div class="finding-head">
        <h2>
          <span class="badge b-\${esc(route)}">\${esc(ROUTE_META[route]?.label || route)}</span>
          \${viewMode === 'ALL' ? \`<span class="run-tag">\${esc(f.mission)} · \${esc(f.runId)}</span>\` : ''}
          <span>\${esc(f.id)}: \${esc(f.title)}</span>
        </h2>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          \${f.owner ? \`<span class="run-tag">\${esc(f.owner)}</span>\` : ''}
          \${f.tatrHuid ? \`<span class="tatr-link">tatr:\${esc(f.tatrHuid)}</span>\` : ''}
          <input type="checkbox" \${selectedFindings.has(f.runId + '::' + f.id) ? 'checked' : ''} onchange="toggleFindingSelect('\${esc(f.runId)}','\${esc(f.id)}',this.checked)" title="Select for bulk delete" style="cursor:pointer;margin-right:4px;" />
          \${d ? \`<span class="badge b-\${esc(d.classification)}">\${esc(d.classification)}</span><span class="badge b-\${esc(d.severity)}">\${esc(d.severity)}</span>\` : \`<span class="badge b-\${esc(f.reportedSeverity)}">reported: \${esc(f.reportedSeverity)}</span>\`}
        </div>
      </div>
      <div class="finding-grid">
        <div class="col">
          <h3>User Pass (Black-Box · \${esc(f.player)})</h3>
          <div class="kv"><label>Steps</label>\${esc(f.steps)}</div>
          <div class="kv"><label>Expected</label>\${esc(f.expected)}</div>
          <div class="kv"><label>Actual</label>\${esc(f.actual)}</div>
          \${shots.length ? \`<div class="kv"><label>Screenshots (click to edit spotlight overlays)</label><div class="shots">\${shots.map(s => {
            const dims = imgDims.get(f.runId + '/' + s) || { W: 1280, H: 840 };
            const anns = (f.annotations || []).filter(a => a.screenshot === s);
            const svgInner = showOverlays ? renderAnnotationSvg(anns, dims.W, dims.H, false, null) : '';
            return \`<div class="shot-card" onclick="openEditor('\${esc(f.runId)}','\${esc(f.id)}','\${esc(s)}')">
              <div class="shot-stage">
                <img src="\${shotUrl(f.runId, s)}" draggable="false" onload="onThumbLoad(this,'\${esc(f.runId)}','\${esc(f.id)}','\${esc(s)}')" />
                <svg class="shot-overlay" viewBox="0 0 \${dims.W} \${dims.H}">\${svgInner}</svg>
              </div>
              <div class="shot-caption"><span>\${esc(s)}</span><b>\${anns.length ? anns.length + ' ✎' : '✎'}</b></div>
            </div>\`;
          }).join('')}</div></div>\` : ''}
          \${eventsText ? \`<div class="kv"><label>Captured Browser Events (\${f.events.length})</label><pre>\${esc(eventsText)}</pre></div>\` : ''}
        </div>
        <div class="col diag">
          <h3>Diagnosis Pass (White-Box)</h3>
          \${d ? \`
            <div class="kv"><label>Root Cause</label>\${esc(d.rootCause)}</div>
            <div class="kv"><label>Code Pointers</label><code>\${esc((d.files || []).join(', ') || '—')}</code></div>
            \${d.contractRef ? \`<div class="kv"><label>Contract Reference</label><code>\${esc(d.contractRef)}</code></div>\` : ''}
            <div class="kv"><label>Suggested Fix</label>\${esc(d.suggestedFix)}</div>
          \` : '<div class="empty">Pending Diagnosis Pass.<br/>Run diagnosis with <code>missions/diagnosis-pass.md</code>.</div>'}
        </div>
      </div>

      <div class="human-pass">
        <div class="hp-header">
          <div class="hp-routes">
            <span class="hp-title">Human Pass</span>
            <button class="btn \${route==='untriaged'?'active':''}" onclick="setRoute('\${esc(f.runId)}','\${esc(f.id)}','untriaged')">Untriaged</button>
            <button class="btn route-ai \${route==='ai_fix'?'active':''}" onclick="setRoute('\${esc(f.runId)}','\${esc(f.id)}','ai_fix')">🤖 AI-Fixable</button>
            <button class="btn route-human \${route==='human_decision'?'active':''}" onclick="setRoute('\${esc(f.runId)}','\${esc(f.id)}','human_decision')">🧑‍💻 Human Decision</button>
            <button class="btn route-decided \${route==='decided'?'active':''}" onclick="setRoute('\${esc(f.runId)}','\${esc(f.id)}','decided')">✔ Decided Outside</button>
            <button class="btn route-done \${route==='done'?'active':''}" onclick="setRoute('\${esc(f.runId)}','\${esc(f.id)}','done')">✅ Done</button>
          </div>
          <span class="hp-saved" id="saved-\${esc(key)}"></span>
        </div>

        \${contextRow}

        <div class="hp-tags-row">
          <span style="font-size:11px;color:var(--muted);text-transform:uppercase">Tags:</span>
          \${activeTags.map(t => \`<span class="tag-pill \${canonicalSet.has(t)?'':'custom'}">\${esc(t)}<button title="Remove tag" onclick="removeTag('\${esc(f.runId)}','\${esc(f.id)}','\${esc(t)}')">×</button></span>\`).join('')}
          <input class="tag-input" placeholder="+ custom tag ↵" onkeydown="if(event.key==='Enter'){event.preventDefault();addTag('\${esc(f.runId)}','\${esc(f.id)}',this.value);this.value='';}" />
          \${availableQuick.slice(0, 8).map(t => \`<button class="tag-chip-add" title="\${esc(t.description)}" onclick="addTag('\${esc(f.runId)}','\${esc(f.id)}','\${esc(t.tag)}')">+ \${esc(t.tag)}</button>\`).join('')}
        </div>

        <textarea class="hp-notes" id="notes-\${esc(key)}"
          placeholder="\${esc(ROUTE_META[route]?.placeholder || 'Human pass notes...')}"
          oninput="scheduleNoteSave('\${esc(f.runId)}','\${esc(f.id)}',this.value)"
          onblur="flushNoteSave('\${esc(f.runId)}','\${esc(f.id)}',this.value)">\${esc(f.notes || '')}</textarea>
      </div>
    </article>\`;
  }).join('');
}

async function patchFinding(runId, id, patch, rerender = true) {
  const res = await fetch('/api/runs/' + encodeURIComponent(runId) + '/findings/' + encodeURIComponent(id), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (!res.ok) { toast('Failed to save'); return null; }
  const out = await res.json();
  const updated = { ...out.finding, runId, mission: findItem(runId, id)?.mission || '', startedAt: findItem(runId, id)?.startedAt || '' };
  const gIdx = allFindings.findIndex(f => f.runId === runId && f.id === id);
  if (gIdx >= 0) allFindings[gIdx] = updated;
  if (currentRunDetail?.findings) {
    const rIdx = currentRunDetail.findings.findIndex(f => f.id === id);
    if (rIdx >= 0) currentRunDetail.findings[rIdx] = updated;
  }
  const runObj = runs.find(r => r.runId === runId);
  if (runObj) {
    const rf = allFindings.filter(f => f.runId === runId);
    runObj.untriaged = rf.filter(f => f.route === 'untriaged').length;
    runObj.aiFix = rf.filter(f => f.route === 'ai_fix').length;
    runObj.humanDecision = rf.filter(f => f.route === 'human_decision').length;
    runObj.decided = rf.filter(f => f.route === 'decided').length;
    runObj.done = rf.filter(f => f.route === 'done').length;
  }
  renderSidebar();
  if (rerender) renderView();
  const savedEl = document.getElementById('saved-' + runId + '__' + id);
  if (savedEl) {
    savedEl.textContent = 'Saved ✓';
    setTimeout(() => { if (savedEl.textContent === 'Saved ✓') savedEl.textContent = ''; }, 1800);
  }
  return updated;
}

function setRoute(runId, id, route) {
  const f = findItem(runId, id);
  const patch = { route };
  if (route === 'ai_fix' && !f?.priority) patch.priority = 'normal';
  if (route === 'human_decision' && !f?.tatrPriority) patch.tatrPriority = 60;
  if (route === 'decided' && !f?.decisionOutcome) patch.decisionOutcome = 'team_decided';
  void patchFinding(runId, id, patch, true);
}

function addTag(runId, id, raw) {
  const tag = String(raw || '').trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  if (!tag) return;
  const f = findItem(runId, id);
  const next = Array.from(new Set([...(f?.tags || []), tag]));
  void patchFinding(runId, id, { tags: next }, true);
}

function removeTag(runId, id, tag) {
  const f = findItem(runId, id);
  const next = (f?.tags || []).filter(t => t !== tag);
  void patchFinding(runId, id, { tags: next }, true);
}

function scheduleNoteSave(runId, id, value) {
  const key = runId + '__' + id;
  clearTimeout(noteTimers.get(key));
  noteTimers.set(key, setTimeout(() => {
    void patchFinding(runId, id, { notes: value }, false);
  }, 550));
}

function flushNoteSave(runId, id, value) {
  const key = runId + '__' + id;
  if (noteTimers.has(key)) {
    clearTimeout(noteTimers.get(key));
    noteTimers.delete(key);
  }
  const f = findItem(runId, id);
  if (f && f.notes !== value) {
    void patchFinding(runId, id, { notes: value }, false);
  }
}

async function triggerTatr(runId, id) {
  const res = await fetch('/api/runs/' + encodeURIComponent(runId) + '/findings/' + encodeURIComponent(id) + '/tatr', { method: 'POST' });
  const data = await res.json();
  if (!res.ok) { toast(data.error || 'Failed to create tatr task'); return; }
  await loadAll();
  if (data.result?.mode === 'created') {
    toast('Created tatr task ' + data.result.huid);
  } else {
    toast('Staged tatr script: ' + data.result.scriptPath);
  }
}

async function openQueueModal(route) {
  ed.open = false;
  const md = await (await fetch('/api/queue?route=' + encodeURIComponent(route) + '&format=md')).text();
  const cliCmd = route === 'ai_fix'
    ? '.scratch/ux-qa/qa queue --route ai_fix'
    : '.scratch/ux-qa/qa export-tatr';
  document.getElementById('modalTitle').textContent = route === 'ai_fix' ? '🤖 AI Fix Queue (Cross-Run)' : '🧑‍💻 Human Decision Queue (tatr)';
  document.getElementById('modalBody').innerHTML = \`
    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px;">
      <button class="btn primary" onclick="copyText(document.getElementById('queuePre').textContent,'Copied queue Markdown')">📋 Copy Markdown Brief</button>
      <button class="btn" onclick="copyText('\${esc(cliCmd)}','Copied CLI command')">⌨ Copy CLI: <code>\${esc(cliCmd)}</code></button>
    </div>
    <pre id="queuePre">\${esc(md)}</pre>
  \`;
  document.getElementById('modal').showModal();
}

function copyText(txt, msg) {
  navigator.clipboard.writeText(txt);
  toast(msg);
}

/* Spotlight Annotation Editor */
function openEditor(runId, findingId, shotName) {
  ed.open = true;
  ed.runId = runId;
  ed.findingId = findingId;
  ed.screenshot = shotName;
  ed.mode = 'select';
  ed.selectedId = null;
  ed.showOverlays = showOverlays;
  ed.drag = null;
  const dims = imgDims.get(runId + '/' + shotName);
  ed.natW = dims?.W || 1280;
  ed.natH = dims?.H || 840;
  const f = findItem(runId, findingId);
  document.getElementById('modalTitle').textContent = \`\${findingId}: \${f?.title || ''} — \${shotName}\`;
  renderEditor();
  document.getElementById('modal').showModal();
}

function closeModal() {
  ed.open = false;
  ed.drag = null;
  document.getElementById('modal').close();
}

function getShotAnnotations() {
  const f = findItem(ed.runId, ed.findingId);
  return (f?.annotations || []).filter(a => a.screenshot === ed.screenshot);
}

async function saveAllAnnotations(nextAll) {
  await patchFinding(ed.runId, ed.findingId, { annotations: nextAll }, true);
  if (ed.open) renderEditorOverlay();
}

function renderEditor() {
  const body = document.getElementById('modalBody');
  const modes = [
    ['select', '✋ Move / Select'],
    ['box', '▭ Add Box'],
    ['circle', '◯ Add Circle'],
    ['arrow', '↗ Add Arrow'],
  ];
  const item = findItem(ed.runId, ed.findingId);
  const isStandaloneEditor = new URLSearchParams(location.search).get('editor') === '1';
  const detailsBar = isStandaloneEditor && item ? \`
    <div style="display:flex;flex-direction:column;gap:8px;padding:10px;background:#0f172a;border:1px solid #334155;border-radius:6px;margin-bottom:8px;">
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input id="edFindingTitle" type="text" value="\${esc(item.title || '')}" placeholder="Finding title..." style="flex:2;min-width:200px;background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:4px;padding:6px 8px;font-size:13px;" />
        <select id="edFindingSeverity" style="background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:4px;padding:6px 8px;font-size:13px;">
          \${['critical','major','minor','cosmetic'].map(s => \`<option value="\${s}" \${item.reportedSeverity===s?'selected':''}>\${s}</option>\`).join('')}
        </select>
        <input id="edFindingNotes" type="text" value="\${esc(item.notes || '')}" placeholder="Notes..." style="flex:2;min-width:180px;background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:4px;padding:6px 8px;font-size:13px;" />
        <button onclick="saveAndCloseEditor()" style="background:#16a34a;color:#fff;border:none;border-radius:4px;padding:6px 12px;font-weight:600;cursor:pointer;">Save & Close</button>
        <button onclick="cancelAndCloseEditor()" style="background:#dc2626;color:#fff;border:none;border-radius:4px;padding:6px 12px;font-weight:600;cursor:pointer;">Cancel</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;">
        <textarea id="edFindingSteps" rows="2" placeholder="Steps to reproduce..." style="background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:4px;padding:6px 8px;font-size:12px;resize:vertical;">\${esc(item.steps || '')}</textarea>
        <textarea id="edFindingExpected" rows="2" placeholder="Expected behavior..." style="background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:4px;padding:6px 8px;font-size:12px;resize:vertical;">\${esc(item.expected || '')}</textarea>
        <textarea id="edFindingActual" rows="2" placeholder="Actual behavior..." style="background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:4px;padding:6px 8px;font-size:12px;resize:vertical;">\${esc(item.actual || '')}</textarea>
      </div>
    </div>
  \` : '';
  body.innerHTML = detailsBar + \`
    <div class="editor-toolbar">
      \${modes.map(([m, label]) => \`<button class="btn \${ed.mode===m?'active':''}" onclick="setEdMode('\${m}')">\${label}</button>\`).join('')}
      <span style="width:6px"></span>
      \${COLORS.map(c => \`<button class="swatch \${ed.color===c?'active':''}" style="background:\${c}" title="Color \${c}" onclick="setEdColor('\${c}')"></button>\`).join('')}
      <input id="edLabelInput" class="editor-input" placeholder="Selected callout label..." oninput="updateSelectedLabel(this.value)" />
      <button class="btn \${ed.showOverlays?'active':''}" id="edToggleBtn" onclick="toggleEdOverlays()">\${ed.showOverlays ? '👁 Overlays ON' : '👁 Overlays OFF'}</button>
      <button class="btn danger" id="edDeleteBtn" onclick="deleteSelectedAnnotation()">🗑 Remove</button>
    </div>
    <div class="editor-wrap">
      <div class="editor-stage">
        <img id="edImg" src="\${shotUrl(ed.runId, ed.screenshot)}" draggable="false" />
        <svg id="edSvg" class="editor-overlay" viewBox="0 0 \${ed.natW} \${ed.natH}"></svg>
      </div>
    </div>
    <div class="ann-strip" id="edStrip"></div>
  \`;

  const img = document.getElementById('edImg');
  const syncImgDims = () => {
    if (!img.naturalWidth || !img.naturalHeight) return;
    ed.natW = img.naturalWidth;
    ed.natH = img.naturalHeight;
    imgDims.set(ed.runId + '/' + ed.screenshot, { W: ed.natW, H: ed.natH });
    const svg = document.getElementById('edSvg');
    if (svg) svg.setAttribute('viewBox', \`0 0 \${ed.natW} \${ed.natH}\`);
    renderEditorOverlay();
  };
  img.onload = syncImgDims;
  if (img.complete && img.naturalWidth) syncImgDims();
  bindEditorEvents();
  renderEditorOverlay();
}

function renderEditorOverlay() {
  const svg = document.getElementById('edSvg');
  if (!svg) return;
  const anns = getShotAnnotations();
  svg.setAttribute('viewBox', \`0 0 \${ed.natW} \${ed.natH}\`);
  svg.style.cursor = ed.mode === 'select' ? 'default' : 'crosshair';
  svg.innerHTML = ed.showOverlays ? renderAnnotationSvg(anns, ed.natW, ed.natH, true, ed.selectedId) : '';

  const sel = anns.find(a => a.id === ed.selectedId);
  const labelInput = document.getElementById('edLabelInput');
  if (labelInput && document.activeElement !== labelInput) {
    labelInput.value = sel?.label || '';
    labelInput.disabled = !sel;
  }
  const delBtn = document.getElementById('edDeleteBtn');
  if (delBtn) delBtn.disabled = !sel;
  const togBtn = document.getElementById('edToggleBtn');
  if (togBtn) {
    togBtn.textContent = ed.showOverlays ? '👁 Overlays ON' : '👁 Overlays OFF';
    togBtn.classList.toggle('active', ed.showOverlays);
  }

  const strip = document.getElementById('edStrip');
  if (strip) {
    strip.innerHTML = anns.length
      ? anns.map(a => \`<span class="ann-pill \${a.id===ed.selectedId?'active':''}" onclick="selectAnnotation('\${esc(a.id)}')">
          <i style="background:\${esc(a.color || '#ff3b8d')}"></i>
          <span>\${esc(a.kind)}\${a.label ? ': ' + esc(a.label) : ''}</span>
          <button title="Remove" onclick="event.stopPropagation();removeAnnotationById('\${esc(a.id)}')">×</button>
        </span>\`).join('')
      : '<span style="font-size:12px;color:var(--muted)">No overlays yet. Pick Add Box / Circle / Arrow above and drag on the image.</span>';
  }
}

function setEdMode(m) { ed.mode = m; renderEditor(); }
function setEdColor(c) {
  ed.color = c;
  const f = findItem(ed.runId, ed.findingId);
  if (f && ed.selectedId) {
    const nextAll = (f.annotations || []).map(a => a.id === ed.selectedId ? { ...a, color: c } : a);
    void saveAllAnnotations(nextAll);
  }
  renderEditor();
}
function toggleEdOverlays() { ed.showOverlays = !ed.showOverlays; renderEditorOverlay(); }
function selectAnnotation(id) { ed.selectedId = id; ed.mode = 'select'; renderEditor(); }

let labelTimer = 0;
function updateSelectedLabel(val) {
  const f = findItem(ed.runId, ed.findingId);
  if (!f || !ed.selectedId) return;
  f.annotations = (f.annotations || []).map(a => a.id === ed.selectedId ? { ...a, label: val } : a);
  renderEditorOverlay();
  clearTimeout(labelTimer);
  labelTimer = setTimeout(() => { void saveAllAnnotations(f.annotations); }, 250);
}

function removeAnnotationById(id) {
  const f = findItem(ed.runId, ed.findingId);
  if (!f) return;
  if (ed.selectedId === id) ed.selectedId = null;
  void saveAllAnnotations((f.annotations || []).filter(a => a.id !== id));
  toast('Removed overlay');
}

function deleteSelectedAnnotation() { if (ed.selectedId) removeAnnotationById(ed.selectedId); }

function bindEditorEvents() {
  const svg = document.getElementById('edSvg');
  if (!svg) return;
  const pt = (e) => {
    const rect = svg.getBoundingClientRect();
    return { x: clamp01((e.clientX - rect.left) / rect.width), y: clamp01((e.clientY - rect.top) / rect.height) };
  };

  svg.onpointerdown = (e) => {
    const p = pt(e);
    const f = findItem(ed.runId, ed.findingId);
    if (!f) return;
    if (!f.annotations) f.annotations = [];

    if (ed.mode !== 'select') {
      if (!ed.showOverlays) ed.showOverlays = true;
      const id = 'A-' + Date.now().toString(36).slice(-5);
      const created = ed.mode === 'arrow'
        ? { id, screenshot: ed.screenshot, kind: 'arrow', x: p.x, y: p.y, x2: p.x, y2: p.y, color: ed.color }
        : ed.mode === 'circle'
          ? { id, screenshot: ed.screenshot, kind: 'circle', x: p.x, y: p.y, w: 0.01, h: 0.01, color: ed.color }
          : { id, screenshot: ed.screenshot, kind: 'box', x: p.x, y: p.y, w: 0.01, h: 0.01, color: ed.color };
      f.annotations = [...f.annotations, created];
      ed.selectedId = id;
      ed.drag = { type: 'create', id, startX: p.x, startY: p.y };
      svg.setPointerCapture(e.pointerId);
      renderEditorOverlay();
      return;
    }

    const annId = e.target?.getAttribute?.('data-ann-id');
    const part = e.target?.getAttribute?.('data-part');
    if (annId) {
      ed.selectedId = annId;
      const orig = f.annotations.find(a => a.id === annId);
      if (orig) {
        ed.drag = { type: part || 'body', id: annId, startX: p.x, startY: p.y, orig: { ...orig } };
        svg.setPointerCapture(e.pointerId);
      }
      renderEditorOverlay();
    } else {
      ed.selectedId = null;
      renderEditorOverlay();
    }
  };

  svg.onpointermove = (e) => {
    if (!ed.drag) return;
    const p = pt(e);
    const f = findItem(ed.runId, ed.findingId);
    if (!f) return;
    const d = ed.drag;
    f.annotations = (f.annotations || []).map(a => {
      if (a.id !== d.id) return a;
      if (d.type === 'create') {
        if (a.kind === 'arrow') return { ...a, x2: p.x, y2: p.y };
        if (a.kind === 'circle') return { ...a, w: Math.max(0.015, Math.abs(p.x - d.startX)), h: Math.max(0.015, Math.abs(p.y - d.startY)) };
        return { ...a, x: Math.min(d.startX, p.x), y: Math.min(d.startY, p.y), w: Math.max(0.015, Math.abs(p.x - d.startX)), h: Math.max(0.015, Math.abs(p.y - d.startY)) };
      }
      const dx = p.x - d.startX, dy = p.y - d.startY;
      const o = d.orig;
      if (d.type === 'body') {
        if (a.kind === 'arrow') return { ...a, x: clamp01(o.x + dx), y: clamp01(o.y + dy), x2: clamp01((o.x2 ?? o.x) + dx), y2: clamp01((o.y2 ?? o.y) + dy) };
        return { ...a, x: clamp01(o.x + dx), y: clamp01(o.y + dy) };
      }
      if (d.type === 'br') {
        if (a.kind === 'circle') return { ...a, w: Math.max(0.015, Math.abs(p.x - o.x)), h: Math.max(0.015, Math.abs(p.y - o.y)) };
        return { ...a, w: Math.max(0.015, p.x - o.x), h: Math.max(0.015, p.y - o.y) };
      }
      if (d.type === 'p1') return { ...a, x: p.x, y: p.y };
      if (d.type === 'p2') return { ...a, x2: p.x, y2: p.y };
      return a;
    });
    renderEditorOverlay();
  };

  svg.onpointerup = () => {
    if (!ed.drag) return;
    const wasCreate = ed.drag.type === 'create';
    ed.drag = null;
    const f = findItem(ed.runId, ed.findingId);
    if (!f) return;
    if (wasCreate) {
      ed.mode = 'select';
      void saveAllAnnotations(f.annotations || []).then(() => renderEditor());
    } else {
      void saveAllAnnotations(f.annotations || []);
    }
  };
}

window.addEventListener('keydown', (e) => {
  if (!ed.open) return;
  if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
  if ((e.key === 'Delete' || e.key === 'Backspace') && ed.selectedId) {
    e.preventDefault();
    deleteSelectedAnnotation();
  }
});

function openRawImg(url, title) {
  ed.open = false;
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').innerHTML = \`<img style="max-width:88vw;max-height:78vh;border-radius:6px;display:block" src="\${url}" />\`;
  document.getElementById('modal').showModal();
}

document.getElementById('refreshBtn').onclick = loadAll;
document.getElementById('aiQueueBtn').onclick = () => openQueueModal('ai_fix');
document.getElementById('decisionQueueBtn').onclick = () => openQueueModal('human_decision');
document.getElementById('toggleGlobalOverlaysBtn').onclick = () => { showOverlays = !showOverlays; renderView(); };
document.getElementById('dockerLogsBtn').onclick = async () => {
  if (viewMode === 'ALL') return;
  ed.open = false;
  const txt = await (await fetch('/api/runs/' + encodeURIComponent(viewMode) + '/docker-logs')).text();
  document.getElementById('modalTitle').textContent = 'Docker Logs — ' + viewMode;
  document.getElementById('modalBody').innerHTML = \`<pre>\${esc(txt.slice(-30000))}</pre>\`;
  document.getElementById('modal').showModal();
};
document.getElementById('galleryBtn').onclick = () => {
  if (viewMode === 'ALL' || !currentRunDetail) return;
  ed.open = false;
  const urls = currentRunDetail.screenshots.map(s => ({ name: s, url: shotUrl(viewMode, s) }));
  document.getElementById('modalTitle').textContent = 'Run Screenshots (' + urls.length + ')';
  document.getElementById('modalBody').innerHTML = \`<div class="shots">\${urls.map(u => \`<div class="shot-card" onclick="openRawImg('\${u.url}','\${esc(u.name)}')"><div class="shot-stage"><img src="\${u.url}" /></div><div class="shot-caption"><span>\${esc(u.name)}</span></div></div>\`).join('')}</div>\`;
  document.getElementById('modal').showModal();
};

async function saveAndCloseEditor() {
  const item = findItem(ed.runId, ed.findingId);
  if (!item) { window.close(); return; }
  const titleEl = document.getElementById('edFindingTitle');
  const sevEl = document.getElementById('edFindingSeverity');
  const notesEl = document.getElementById('edFindingNotes');
  const stepsEl = document.getElementById('edFindingSteps');
  const expectedEl = document.getElementById('edFindingExpected');
  const actualEl = document.getElementById('edFindingActual');
  await patchFinding(ed.runId, ed.findingId, {
    title: titleEl ? titleEl.value.trim() || item.title : item.title,
    reportedSeverity: sevEl ? sevEl.value : item.reportedSeverity,
    notes: notesEl ? notesEl.value : item.notes,
    steps: stepsEl ? stepsEl.value : item.steps,
    expected: expectedEl ? expectedEl.value : item.expected,
    actual: actualEl ? actualEl.value : item.actual,
  }, false);
  toast('Saved!');
  window.close();
}

const selectedFindings = new Set();

function toggleFindingSelect(runId, id, checked) {
  const key = runId + '::' + id;
  if (checked) selectedFindings.add(key);
  else selectedFindings.delete(key);
  renderView();
}

async function deleteSelectedFindings() {
  if (selectedFindings.size === 0) return;
  const items = Array.from(selectedFindings).map(k => {
    const idx = k.indexOf('::');
    return { runId: k.slice(0, idx), id: k.slice(idx + 2) };
  });
  await fetch('/api/findings/bulk-delete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items }),
  });
  selectedFindings.clear();
  toast('Deleted ' + items.length + ' finding(s)');
  await loadAll();
}

async function cancelAndCloseEditor() {
  if (ed.runId && ed.findingId) {
    await fetch('/api/runs/' + encodeURIComponent(ed.runId) + '/findings/' + encodeURIComponent(ed.findingId), {
      method: 'DELETE',
    });
  }
  window.close();
}

(async () => {
  const params = new URLSearchParams(location.search);
  if (params.get('editor') === '1') {
    document.getElementById('modal').addEventListener('cancel', (e) => e.preventDefault());
  }
  await loadAll();
  if (params.get('editor') === '1') {
    const runId = params.get('runId');
    const findingId = params.get('findingId');
    if (runId && findingId) {
      const item = findItem(runId, findingId);
      if (item && item.screenshots && item.screenshots.length > 0) {
        openEditor(runId, findingId, item.screenshots[0]);
      }
    }
  }
})();
</script>
</body>
</html>`;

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

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${PORT}`);
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS_HEADERS);
    res.end();
    return;
  }

  const sendText = (text: string, status = 200, contentType = 'text/plain; charset=utf-8') => {
    res.writeHead(status, { ...CORS_HEADERS, 'Content-Type': contentType });
    res.end(text);
  };
  const json = (data: unknown, status = 200) => {
    res.writeHead(status, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data, null, 2));
  };

  if (req.method === 'GET' && url.pathname === '/') {
    return sendText(HTML, 200, 'text/html; charset=utf-8');
  }

    if (req.method === 'GET' && url.pathname === '/api/tags') {
      return json(parseTagsRegistry(REPO_ROOT));
    }

    if (req.method === 'GET' && url.pathname === '/api/runs') {
      return json(listRuns());
    }

    if (req.method === 'GET' && url.pathname === '/api/findings') {
      return json(loadAllFindings(RUNS_DIR));
    }

    if (req.method === 'GET' && url.pathname === '/api/queue') {
      const rawRoute = url.searchParams.get('route') ?? 'ai_fix';
      if (!(VALID_ROUTES as readonly string[]).includes(rawRoute)) {
        return json({ error: 'Invalid route' }, 400);
      }
      const route = rawRoute as HumanRoute;
      const items = sortQueueFindings(loadAllFindings(RUNS_DIR), route);
      if (url.searchParams.get('format') === 'md') {
        return sendText(formatQueueMarkdown(items, route, QA_ROOT), 200, 'text/markdown; charset=utf-8');
      }
      return json({ route, total: items.length, items });
    }

    const detailMatch = url.pathname.match(/^\/api\/runs\/([^/]+)$/);
    if (req.method === 'GET' && detailMatch) {
      const detail = getRunDetail(decodeURIComponent(detailMatch[1]));
      return detail ? json(detail) : json({ error: 'Not found' }, 404);
    }

    const logMatch = url.pathname.match(/^\/api\/runs\/([^/]+)\/docker-logs$/);
    if (req.method === 'GET' && logMatch) {
      const runId = decodeURIComponent(logMatch[1]);
      if (!SAFE_SEGMENT.test(runId)) return sendText('Invalid runId', 400);
      const file = path.join(RUNS_DIR, runId, 'docker-logs.txt');
      if (!fs.existsSync(file)) return sendText('No docker logs captured.', 404);
      return sendText(fs.readFileSync(file, 'utf8'));
    }

    const shotMatch = url.pathname.match(/^\/api\/runs\/([^/]+)\/screenshots\/([^/]+)$/);
    if (req.method === 'GET' && shotMatch) {
      const runId = decodeURIComponent(shotMatch[1]);
      const name = decodeURIComponent(shotMatch[2]);
      if (!SAFE_SEGMENT.test(runId) || !SAFE_SEGMENT.test(name)) return sendText('Invalid path', 400);
      const file = path.join(RUNS_DIR, runId, 'screenshots', name);
      if (!fs.existsSync(file)) return sendText('Not found', 404);
      res.writeHead(200, { ...CORS_HEADERS, 'Content-Type': 'image/png' });
      res.end(fs.readFileSync(file));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/capture') {
      const body = await readJsonBody(req);
      const imageDataUrl = typeof body.imageDataUrl === 'string' ? body.imageDataUrl : '';
      const match = imageDataUrl.match(/^data:image\/png;base64,(.+)$/);
      if (!match) return json({ error: 'Invalid imageDataUrl (expected PNG data URL)' }, 400);

      const now = new Date();
      const day = now.toISOString().slice(0, 10);
      const runId = `manual-${day}`;
      const runDir = path.join(RUNS_DIR, runId);
      const shotsDir = path.join(runDir, 'screenshots');
      fs.mkdirSync(shotsDir, { recursive: true });

      const metaPath = path.join(runDir, 'meta.json');
      if (!fs.existsSync(metaPath)) {
        fs.writeFileSync(
          metaPath,
          JSON.stringify({ runId, mission: 'manual-browser-capture', startedAt: now.toISOString() }, null, 2),
        );
      }

      const findingId = `F-${now.getTime().toString(36)}`;
      const shotName = `${findingId}.png`;
      fs.writeFileSync(path.join(shotsDir, shotName), Buffer.from(match[1], 'base64'));

      const pageUrl = typeof body.pageUrl === 'string' ? body.pageUrl : '';
      const pageTitle = typeof body.pageTitle === 'string' && body.pageTitle.trim() ? body.pageTitle.trim() : 'Manual QA Finding';
      const findings = loadRunFindings(RUNS_DIR, runId);
      const record = normalizeFinding({
        id: findingId,
        createdAt: now.toISOString(),
        player: 'human',
        url: pageUrl,
        title: pageTitle,
        reportedSeverity: 'major',
        steps: '',
        expected: '',
        actual: '',
        screenshots: [shotName],
        events: [],
        route: 'untriaged',
        notes: '',
        tags: [],
        annotations: [],
      });
      findings.push(record);
      saveRunFindings(RUNS_DIR, runId, findings);

      const editorUrl = `http://127.0.0.1:${PORT}/?editor=1&runId=${encodeURIComponent(runId)}&findingId=${encodeURIComponent(findingId)}`;
      return json({ ok: true, runId, findingId, editorUrl });
    }

    if (req.method === 'POST' && url.pathname === '/api/findings/bulk-delete') {
      const body = await readJsonBody(req);
      const items = Array.isArray(body.items) ? body.items : [];
      const byRun = new Map<string, Set<string>>();
      for (const it of items) {
        if (!it || typeof it !== 'object') continue;
        const r = (it as Record<string, unknown>).runId;
        const id = (it as Record<string, unknown>).id;
        if (typeof r === 'string' && typeof id === 'string' && SAFE_SEGMENT.test(r)) {
          if (!byRun.has(r)) byRun.set(r, new Set());
          byRun.get(r)!.add(id);
        }
      }
      let deleted = 0;
      for (const [runId, ids] of byRun.entries()) {
        const findings = loadRunFindings(RUNS_DIR, runId);
        const next = findings.filter((f) => !ids.has(f.id));
        deleted += findings.length - next.length;
        saveRunFindings(RUNS_DIR, runId, next);
      }
      return json({ ok: true, deleted });
    }

    const delMatch = url.pathname.match(/^\/api\/runs\/([^/]+)\/findings\/([^/]+)$/);
    if (req.method === 'DELETE' && delMatch) {
      const runId = decodeURIComponent(delMatch[1]);
      const findingId = decodeURIComponent(delMatch[2]);
      if (!SAFE_SEGMENT.test(runId)) return json({ error: 'Invalid runId' }, 400);
      const findings = loadRunFindings(RUNS_DIR, runId);
      const next = findings.filter((f) => f.id !== findingId);
      saveRunFindings(RUNS_DIR, runId, next);
      return json({ ok: true, deleted: findings.length - next.length });
    }

    const tatrMatch = url.pathname.match(/^\/api\/runs\/([^/]+)\/findings\/([^/]+)\/tatr$/);
    if (req.method === 'POST' && tatrMatch) {
      const runId = decodeURIComponent(tatrMatch[1]);
      const findingId = decodeURIComponent(tatrMatch[2]);
      if (!SAFE_SEGMENT.test(runId)) return json({ error: 'Invalid runId' }, 400);
      const findings = loadRunFindings(RUNS_DIR, runId);
      const target = findings.find((f) => f.id === findingId);
      if (!target) return json({ error: 'Finding not found' }, 404);
      const metaPath = path.join(RUNS_DIR, runId, 'meta.json');
      const meta = fs.existsSync(metaPath) ? (JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Record<string, unknown>) : {};
      const mission = String(meta.mission ?? 'exploratory');
      const result = createOrStageTatrTask({ repoRoot: REPO_ROOT, qaRoot: QA_ROOT, runId, mission, finding: target });
      if (result.mode === 'created') {
        target.tatrHuid = result.huid;
        delete target.tatrExportPath;
      } else {
        target.tatrExportPath = result.scriptPath;
      }
      saveRunFindings(RUNS_DIR, runId, findings);
      return json({ ok: true, result, finding: target });
    }

    const patchMatch = url.pathname.match(/^\/api\/runs\/([^/]+)\/findings\/([^/]+)$/);
    if (req.method === 'PATCH' && patchMatch) {
      const runId = decodeURIComponent(patchMatch[1]);
      const findingId = decodeURIComponent(patchMatch[2]);
      if (!SAFE_SEGMENT.test(runId)) return json({ error: 'Invalid runId' }, 400);
      const findings = loadRunFindings(RUNS_DIR, runId);
      const target = findings.find((f) => f.id === findingId);
      if (!target) return json({ error: 'Finding not found' }, 404);
      const body = await readJsonBody(req);

      if (typeof body.route === 'string' && (VALID_ROUTES as readonly string[]).includes(body.route)) {
        target.route = body.route as HumanRoute;
        target.status =
          body.route === 'done'
            ? 'fixed'
            : body.route === 'decided'
              ? 'wontfix'
              : body.route === 'untriaged'
                ? 'new'
                : 'confirmed';
        if (body.route === 'decided' && !target.decidedAt) {
          target.decidedAt = new Date().toISOString();
        }
      }
      if (typeof body.notes === 'string') {
        target.notes = body.notes;
      }
      if (Array.isArray(body.tags)) {
        target.tags = Array.from(
          new Set(
            body.tags
              .filter((t): t is string => typeof t === 'string')
              .map((t) => t.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, ''))
              .filter((t) => t.length > 0 && t.length <= 40),
          ),
        );
      }
      if (typeof body.owner === 'string') {
        const cleanedOwner = body.owner.trim();
        if (cleanedOwner) target.owner = cleanedOwner;
        else delete target.owner;
      }
      if (typeof body.priority === 'string' && (VALID_AI_PRIORITIES as readonly string[]).includes(body.priority)) {
        target.priority = body.priority as AiPriority;
      }
      if (typeof body.tatrPriority === 'number' && Number.isFinite(body.tatrPriority)) {
        target.tatrPriority = Math.max(10, Math.min(90, Math.round(body.tatrPriority)));
      }
      if (typeof body.decisionOutcome === 'string' && (VALID_OUTCOMES as readonly string[]).includes(body.decisionOutcome)) {
        target.decisionOutcome = body.decisionOutcome as DecisionOutcome;
        target.decidedAt = new Date().toISOString();
      }
      if (typeof body.title === 'string' && body.title.trim()) {
        (target as { title: string }).title = body.title.trim();
      }
      if (typeof body.reportedSeverity === 'string' && body.reportedSeverity.trim()) {
        (target as { reportedSeverity: string }).reportedSeverity = body.reportedSeverity.trim();
      }
      if (typeof body.steps === 'string') {
        (target as { steps: string }).steps = body.steps;
      }
      if (typeof body.expected === 'string') {
        (target as { expected: string }).expected = body.expected;
      }
      if (typeof body.actual === 'string') {
        (target as { actual: string }).actual = body.actual;
      }
      if ('annotations' in body) {
        const cleaned = sanitizeAnnotations(body.annotations);
        if (!cleaned) return json({ error: 'Invalid annotations array' }, 400);
        target.annotations = cleaned;
      }
      saveRunFindings(RUNS_DIR, runId, findings);
      return json({ ok: true, finding: target });
    }

    return sendText('Not found', 404);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`CubeArena Bug Studio Dashboard listening on http://127.0.0.1:${PORT}`);
});

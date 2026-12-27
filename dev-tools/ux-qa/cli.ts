import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import {
  VALID_ROUTES,
  createOrStageTatrTask,
  formatQueueMarkdown,
  loadAllFindings,
  loadRunFindings,
  saveRunFindings,
  sortQueueFindings,
  type HumanRoute,
} from './human-pass.ts';

const PORT = Number(process.env.QA_DAEMON_PORT ?? 4176);
const DAEMON_URL = `http://127.0.0.1:${PORT}`;
const QA_ROOT = process.env.QA_ROOT ?? path.resolve(import.meta.dir);
const REPO_ROOT = process.env.QA_REPO_ROOT ?? path.resolve(QA_ROOT, '../..');
const RUNS_DIR = path.join(QA_ROOT, 'runs');

function parseArgs(argv: readonly string[]): { readonly flags: Record<string, string | boolean>; readonly positional: string[] } {
  const flags: Record<string, string | boolean> = {};
  const positional: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i += 1;
      }
    } else {
      positional.push(arg);
    }
  }
  return { flags, positional };
}

async function daemonHealthy(): Promise<boolean> {
  try {
    const res = await fetch(`${DAEMON_URL}/health`);
    return res.ok;
  } catch {
    return false;
  }
}

async function ensureDaemon(): Promise<void> {
  if (await daemonHealthy()) return;
  const child = spawn(process.execPath, [path.join(QA_ROOT, 'daemon.ts')], {
    detached: true,
    stdio: 'ignore',
    env: process.env,
  });
  child.unref();
  for (let i = 0; i < 40; i++) {
    if (await daemonHealthy()) return;
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Failed to start Playwright QA daemon.');
}

async function postDaemon(endpoint: string, body: Record<string, unknown>): Promise<unknown> {
  await ensureDaemon();
  const res = await fetch(`${DAEMON_URL}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let parsed: unknown = text;
  try {
    parsed = JSON.parse(text);
  } catch {
    // raw text
  }
  if (!res.ok) {
    console.error(typeof parsed === 'string' ? parsed : JSON.stringify(parsed, null, 2));
    process.exit(1);
  }
  return parsed;
}

function latestRunId(): string {
  if (!fs.existsSync(RUNS_DIR)) throw new Error('No runs directory found.');
  const dirs = fs
    .readdirSync(RUNS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => {
      const metaPath = path.join(RUNS_DIR, d.name, 'meta.json');
      if (!fs.existsSync(metaPath)) return { name: d.name, startedAt: '' };
      try {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as { startedAt?: string };
        return { name: d.name, startedAt: String(meta.startedAt ?? '') };
      } catch {
        return { name: d.name, startedAt: '' };
      }
    })
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt) || b.name.localeCompare(a.name));
  if (!dirs[0]) throw new Error('No runs found.');
  return dirs[0].name;
}

function loadEnvFile(): Record<string, string> {
  const envPath = path.join(REPO_ROOT, '.env');
  const map: Record<string, string> = {};
  if (!fs.existsSync(envPath)) return map;
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) map[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }
  return map;
}

async function main(): Promise<void> {
  const { flags, positional } = parseArgs(process.argv.slice(2));
  const cmd = positional[0];
  const player = String(flags.as ?? flags.player ?? 'alice');

  if (!cmd || cmd === 'help' || flags.help) {
    console.log(`CubeArena UX-QA CLI

Usage:
  ./qa start [--mission <name>]
  ./qa [--as alice|bob|charlie|dave] goto [url]
  ./qa [--as alice] snapshot
  ./qa [--as alice] aria-snapshot
  ./qa [--as alice] a11y-audit
  ./qa [--as alice] axe-audit
  ./qa audit [--lighthouse] [--themes gta,default,dark] [--viewports desktop,iphone-14] [--save-run]
  ./qa [--as alice] vision <none|deuteranopia|protanopia|tritanopia|achromatopsia|blurredVision|reducedContrast>
  ./qa [--as alice] media [--reduced-motion reduce|no-preference] [--forced-colors active|none] [--contrast more|no-preference]
  ./qa [--as alice] device <desktop|iphone-14|iphone-se|small-android|iphone-landscape|iphone-keyboard>
  ./qa [--as alice] touch-draw [cube-rough|scribble|dot|vertical-drag]
  ./qa [--as alice] mobile-audit
  ./qa [--as alice] click <e1|selector>
  ./qa [--as alice] fill <e1|selector> <value>
  ./qa [--as alice] select <e1|selector> <value>
  ./qa [--as alice] press <Enter|Tab|Escape>
  ./qa [--as alice] draw [cube-rough|scribble|dot|outside|empty|<json>]
  ./qa [--as alice] offline <true|false>
  ./qa [--as alice] back | forward | cookies
  ./qa [--as alice] reload
  ./qa [--as alice] viewport <width> <height>
  ./qa [--as alice] wait <ms>
  ./qa [--as alice] upload <e1|selector> <filePath>
  ./qa [--as alice] screenshot <label>
  ./qa [--as alice] logs [limit]

Multi-user zero-token bots:
  ./qa bot signup-join --player bob --room <uuid> [--ready false]
  ./qa bot ready --player bob [--room <uuid>]
  ./qa bot play --player bob --room <uuid> [--behavior normal|empty|double-submit|chaos|disconnect]
  ./qa bot chat-spam --player bob --room <uuid> [--count 5]
  ./qa bot race-join --room <uuid> [--players bob,charlie,dave,eve]
  ./qa bot security-fuzz --room <uuid> [--player bob] [--outsider eve]
  ./qa bot subject-fuzz --room <uuid> [--player bob] [--outsider eve] [--check-leave true]
  ./qa bot leave --player bob [--room <uuid>]

Findings & Diagnosis:
  ./qa finding --title "..." --severity <high|medium|low|ux> --player alice --steps "..." --expected "..." --actual "..." [--screenshots "001-alice-foo.png,002-alice-bar.png"] [--capture-now]
  ./qa diagnose --run <runId> --finding <F-001> --classification <bug|contract_violation|ux_friction|false_positive> --severity <critical|high|medium|low> --root-cause "..." --files "a.ts:10,b.ts:20" --suggested-fix "..." [--contract "..."]
  ./qa annotate --run <runId> --finding <F-001> --screenshot <file.png> --kind <box|circle|arrow> --x <0..1> --y <0..1> [--w <0..1> --h <0..1>] [--x2 <0..1> --y2 <0..1>] [--label "..."] [--color "#ff3b8d"]
  ./qa queue [--route ai_fix|human_decision|untriaged|decided|done] [--format md|json]
  ./qa export-tatr [--run <runId>] [--all]
  ./qa capture-docker-logs [--run <runId>] [--since 15m]
  ./qa cleanup
  ./qa dashboard [--port 4177]
  ./qa stop`);
    return;
  }

  if (cmd === 'start') {
    const out = await postDaemon('/run/start', {
      mission: typeof flags.mission === 'string' ? flags.mission : 'exploratory',
      runId: typeof flags.run === 'string' ? flags.run : undefined,
    });
    console.log(JSON.stringify(out, null, 2));
    return;
  }

  if (cmd === 'stop') {
    if (!(await daemonHealthy())) {
      console.log(JSON.stringify({ ok: true, alreadyStopped: true }));
      return;
    }
    const out = await postDaemon('/stop', {});
    console.log(JSON.stringify(out, null, 2));
    return;
  }

  if (cmd === 'dashboard') {
    const port = String(flags.port ?? 4177);
    const child = spawn(process.execPath, [path.join(QA_ROOT, 'dashboard.ts')], {
      stdio: 'inherit',
      env: { ...process.env, QA_DASHBOARD_PORT: port },
    });
    child.on('exit', (code) => process.exit(code ?? 0));
    return;
  }

  if (cmd === 'queue') {
    const rawRoute = typeof flags.route === 'string' ? flags.route : 'ai_fix';
    if (!(VALID_ROUTES as readonly string[]).includes(rawRoute)) {
      throw new Error(`Invalid route "${rawRoute}". Expected one of: ${VALID_ROUTES.join(', ')}`);
    }
    const route = rawRoute as HumanRoute;
    const format = typeof flags.format === 'string' ? flags.format : 'md';
    const items = sortQueueFindings(loadAllFindings(RUNS_DIR), route);
    if (format === 'json') {
      console.log(JSON.stringify({ route, total: items.length, items }, null, 2));
    } else {
      console.log(formatQueueMarkdown(items, route, QA_ROOT));
    }
    return;
  }

  if (cmd === 'export-tatr') {
    const filterRun = typeof flags.run === 'string' ? flags.run : undefined;
    const includeExisting = flags.all === true;
    const all = loadAllFindings(RUNS_DIR).filter(
      (f) => f.route === 'human_decision' && (!filterRun || f.runId === filterRun) && (includeExisting || (!f.tatrHuid && !f.tatrExportPath)),
    );
    const results: Array<Record<string, unknown>> = [];
    for (const item of all) {
      const list = loadRunFindings(RUNS_DIR, item.runId);
      const target = list.find((f) => f.id === item.id);
      if (!target) continue;
      const res = createOrStageTatrTask({
        repoRoot: REPO_ROOT,
        qaRoot: QA_ROOT,
        runId: item.runId,
        mission: item.mission,
        finding: target,
      });
      if (res.mode === 'created') {
        target.tatrHuid = res.huid;
        delete target.tatrExportPath;
      } else {
        target.tatrExportPath = res.scriptPath;
      }
      saveRunFindings(RUNS_DIR, item.runId, list);
      results.push({ runId: item.runId, findingId: item.id, owner: target.owner ?? null, ...res });
    }
    console.log(JSON.stringify({ ok: true, exported: results.length, results }, null, 2));
    return;
  }

  if (cmd === 'capture-docker-logs') {
    const runId = typeof flags.run === 'string' ? flags.run : latestRunId();
    const since = typeof flags.since === 'string' ? flags.since : '15m';
    const logs = execFileSync(
      'docker',
      ['compose', '--env-file', path.join(REPO_ROOT, '.env'), '-f', path.join(REPO_ROOT, 'setup/compose.yaml'), 'logs', '--no-color', '--since', since, 'api', 'worker', 'frontend'],
      { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 },
    );
    const outPath = path.join(RUNS_DIR, runId, 'docker-logs.txt');
    fs.writeFileSync(outPath, logs);
    console.log(JSON.stringify({ ok: true, runId, path: outPath, bytes: logs.length }));
    return;
  }

  if (cmd === 'cleanup') {
    const env = loadEnvFile();
    const user = env.POSTGRES_USER ?? 'postgres';
    const db = env.POSTGRES_DB ?? 'transcendence';
    const sql = `
BEGIN;
CREATE TEMP TABLE _qa_users AS SELECT id FROM "User" WHERE email LIKE 'qa-%@qa.local';
CREATE TEMP TABLE _qa_rooms AS SELECT id FROM "Room" WHERE "hostId" IN (SELECT id FROM _qa_users);
CREATE TEMP TABLE _qa_rounds AS SELECT id FROM "Round" WHERE "roomId" IN (SELECT id FROM _qa_rooms)
   OR id IN (SELECT "roundId" FROM "RoundParticipant" WHERE "userId" IN (SELECT id FROM _qa_users));

UPDATE "Room" SET "activeRoundId" = NULL WHERE "activeRoundId" IN (SELECT id FROM _qa_rounds);
DELETE FROM "Submission" WHERE "participantId" IN (
  SELECT id FROM "RoundParticipant" WHERE "roundId" IN (SELECT id FROM _qa_rounds) OR "userId" IN (SELECT id FROM _qa_users)
);
DELETE FROM "RoundResult" WHERE "roundId" IN (SELECT id FROM _qa_rounds);
DELETE FROM "ScoringJob" WHERE "roundId" IN (SELECT id FROM _qa_rounds);
DELETE FROM "RoundParticipant" WHERE "roundId" IN (SELECT id FROM _qa_rounds) OR "userId" IN (SELECT id FROM _qa_users);
DELETE FROM "Round" WHERE id IN (SELECT id FROM _qa_rounds);
DELETE FROM "RoomMessage" WHERE "roomId" IN (SELECT id FROM _qa_rooms) OR "authorId" IN (SELECT id FROM _qa_users);
DELETE FROM "RoomInvitation" WHERE "roomId" IN (SELECT id FROM _qa_rooms) OR "senderId" IN (SELECT id FROM _qa_users) OR "recipientId" IN (SELECT id FROM _qa_users);
DELETE FROM "RoomParticipant" WHERE "roomId" IN (SELECT id FROM _qa_rooms) OR "userId" IN (SELECT id FROM _qa_users);
DELETE FROM "Room" WHERE id IN (SELECT id FROM _qa_rooms);
DELETE FROM "FriendRequest" WHERE "senderId" IN (SELECT id FROM _qa_users) OR "recipientId" IN (SELECT id FROM _qa_users);
DELETE FROM "Friend" WHERE "userId" IN (SELECT id FROM _qa_users) OR "friendId" IN (SELECT id FROM _qa_users);
DELETE FROM "Session" WHERE "userId" IN (SELECT id FROM _qa_users);
DELETE FROM "User" WHERE id IN (SELECT id FROM _qa_users);
COMMIT;
SELECT COUNT(*) AS remaining_qa_users FROM "User" WHERE email LIKE 'qa-%@qa.local';
`;
    const out = execFileSync(
      'docker',
      ['compose', '--env-file', path.join(REPO_ROOT, '.env'), '-f', path.join(REPO_ROOT, 'setup/compose.yaml'), 'exec', '-T', 'db', 'psql', '-U', user, '-d', db],
      { input: sql, encoding: 'utf8' },
    );
    console.log(out.trim());
    return;
  }

  if (cmd === 'diagnose') {
    const runId = typeof flags.run === 'string' ? flags.run : latestRunId();
    const findingId = String(flags.finding ?? '');
    if (!findingId) throw new Error('diagnose requires --finding <F-001>');
    const file = path.join(RUNS_DIR, runId, 'findings.json');
    const findings = JSON.parse(fs.readFileSync(file, 'utf8')) as Array<Record<string, unknown>>;
    const target = findings.find((f) => f.id === findingId);
    if (!target) throw new Error(`Finding ${findingId} not found in run ${runId}`);
    const files = String(flags.files ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    target.diagnosis = {
      classification: String(flags.classification ?? 'bug'),
      severity: String(flags.severity ?? 'medium'),
      rootCause: String(flags['root-cause'] ?? ''),
      files,
      contractRef: typeof flags.contract === 'string' ? flags.contract : undefined,
      suggestedFix: String(flags['suggested-fix'] ?? ''),
      diagnosedAt: new Date().toISOString(),
    };
    fs.writeFileSync(file, JSON.stringify(findings, null, 2));
    console.log(JSON.stringify({ ok: true, runId, findingId, diagnosis: target.diagnosis }, null, 2));
    return;
  }

  if (cmd === 'annotate') {
    const runId = typeof flags.run === 'string' ? flags.run : latestRunId();
    const findingId = String(flags.finding ?? '');
    const screenshot = path.basename(String(flags.screenshot ?? ''));
    const kind = String(flags.kind ?? 'box');
    if (!findingId || !screenshot || !['box', 'circle', 'arrow'].includes(kind)) {
      throw new Error('annotate requires --finding <F-001> --screenshot <file.png> --kind <box|circle|arrow>');
    }
    const file = path.join(RUNS_DIR, runId, 'findings.json');
    const findings = JSON.parse(fs.readFileSync(file, 'utf8')) as Array<Record<string, unknown>>;
    const target = findings.find((f) => f.id === findingId);
    if (!target) throw new Error(`Finding ${findingId} not found in run ${runId}`);
    const list = Array.isArray(target.annotations) ? (target.annotations as Array<Record<string, unknown>>) : [];
    const id = `A-${String(list.length + 1).padStart(2, '0')}`;
    const clamp = (v: unknown, def: number) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : def;
    };
    const ann: Record<string, unknown> = {
      id,
      screenshot,
      kind,
      x: clamp(flags.x, 0.1),
      y: clamp(flags.y, 0.1),
      color: typeof flags.color === 'string' ? flags.color : '#ff3b8d',
    };
    if (kind === 'arrow') {
      ann.x2 = clamp(flags.x2, 0.3);
      ann.y2 = clamp(flags.y2, 0.3);
    } else {
      ann.w = clamp(flags.w, 0.15);
      ann.h = clamp(flags.h, 0.1);
    }
    if (typeof flags.label === 'string' && flags.label) ann.label = flags.label;
    list.push(ann);
    target.annotations = list;
    fs.writeFileSync(file, JSON.stringify(findings, null, 2));
    console.log(JSON.stringify({ ok: true, runId, findingId, annotation: ann }, null, 2));
    return;
  }

  if (cmd === 'finding') {
    const screenshots = typeof flags.screenshots === 'string'
      ? flags.screenshots.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    const out = await postDaemon('/finding', {
      player,
      title: String(flags.title ?? positional.slice(1).join(' ') ?? 'Untitled'),
      severity: String(flags.severity ?? 'medium'),
      steps: String(flags.steps ?? ''),
      expected: String(flags.expected ?? ''),
      actual: String(flags.actual ?? ''),
      screenshots,
      captureNow: flags['capture-now'] === true,
    });
    console.log(JSON.stringify(out, null, 2));
    return;
  }

  if (cmd === 'bot') {
    const action = positional[1];
    if (!action) throw new Error('bot requires a subcommand');
    const readyFlag = flags.ready === 'false' ? false : true;
    const out = await postDaemon('/bot', {
      action,
      player: String(flags.player ?? 'bob'),
      outsider: typeof flags.outsider === 'string' ? flags.outsider : undefined,
      room: typeof flags.room === 'string' ? flags.room : undefined,
      behavior: typeof flags.behavior === 'string' ? flags.behavior : undefined,
      count: typeof flags.count === 'string' ? Number(flags.count) : undefined,
      players: typeof flags.players === 'string' ? flags.players : undefined,
      ready: readyFlag,
      'check-leave': flags['check-leave'] === true || flags['check-leave'] === 'true',
    });
    console.log(JSON.stringify(out, null, 2));
    return;
  }

  if (cmd === 'audit') {
    const child = spawn(process.execPath, [path.join(QA_ROOT, 'audit.ts'), ...process.argv.slice(3)], {
      stdio: 'inherit',
      env: process.env,
    });
    await new Promise<void>((resolve, reject) => {
      child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`audit exited with ${code}`))));
      child.on('error', reject);
    });
    return;
  }

  // Browser player actions
  const payload: Record<string, unknown> = { player, cmd };
  if (cmd === 'goto') payload.url = positional[1];
  else if (cmd === 'click') payload.target = positional[1];
  else if (cmd === 'fill') {
    payload.target = positional[1];
    payload.value = positional.slice(2).join(' ');
  } else if (cmd === 'select') {
    payload.target = positional[1];
    payload.value = positional[2];
  } else if (cmd === 'press') payload.key = positional[1];
  else if (cmd === 'draw') {
    const raw = positional[1] ?? 'cube-rough';
    payload.strokes = raw.startsWith('[') ? JSON.parse(raw) : raw;
  } else if (cmd === 'viewport') {
    payload.width = Number(positional[1] ?? 1280);
    payload.height = Number(positional[2] ?? 840);
  } else if (cmd === 'offline') {
    payload.offline = positional[1] !== 'false';
  } else if (cmd === 'wait') payload.ms = Number(positional[1] ?? 1000);
  else if (cmd === 'upload') {
    payload.target = positional[1];
    payload.file = positional[2];
  } else if (cmd === 'screenshot') payload.label = positional[1] ?? 'view';
  else if (cmd === 'logs') payload.limit = Number(positional[1] ?? 30);
  else if (cmd === 'vision') payload.type = positional[1] ?? 'none';
  else if (cmd === 'media') {
    if (typeof flags['reduced-motion'] === 'string') payload.reducedMotion = flags['reduced-motion'];
    if (typeof flags['forced-colors'] === 'string') payload.forcedColors = flags['forced-colors'];
    if (typeof flags.contrast === 'string') payload.contrast = flags.contrast;
  } else if (cmd === 'device') {
    payload.preset = positional[1] ?? 'iphone-14';
  } else if (cmd === 'touch-draw') {
    payload.strokes = positional[1] ?? 'cube-rough';
  }

  const out = await postDaemon('/action', payload);
  console.log(JSON.stringify(out, null, 2));
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});

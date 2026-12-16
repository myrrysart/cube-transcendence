import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export type HumanRoute = 'untriaged' | 'ai_fix' | 'human_decision' | 'decided' | 'done';
export type AiPriority = 'high' | 'normal' | 'low';
export type DecisionOutcome = 'accepted' | 'fixed_elsewhere' | 'wontfix' | 'duplicate' | 'team_decided';

export type Annotation = {
  readonly id: string;
  readonly screenshot: string;
  readonly kind: 'box' | 'circle' | 'arrow';
  readonly x: number;
  readonly y: number;
  readonly w?: number;
  readonly h?: number;
  readonly x2?: number;
  readonly y2?: number;
  readonly label?: string;
  readonly color?: string;
};

export type FindingDiagnosis = {
  readonly classification: 'bug' | 'contract_violation' | 'ux_friction' | 'false_positive';
  readonly severity: 'critical' | 'high' | 'medium' | 'low';
  readonly rootCause: string;
  readonly files: readonly string[];
  readonly contractRef?: string;
  readonly suggestedFix: string;
  readonly diagnosedAt: string;
};

export type FindingRecord = {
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
  readonly events: readonly { readonly ts: string; readonly player: string; readonly kind: string; readonly message: string }[];
  // Legacy status retained for backward compatibility, synced from route
  status?: string;
  // Human Pass fields
  route: HumanRoute;
  notes: string;
  tags: string[];
  owner?: string;
  priority?: AiPriority;
  tatrPriority?: number;
  decisionOutcome?: DecisionOutcome;
  decidedAt?: string;
  tatrHuid?: string;
  tatrExportPath?: string;
  annotations?: Annotation[];
  diagnosis?: FindingDiagnosis;
};

export type TagEntry = {
  readonly tag: string;
  readonly description: string;
};

export type ParsedTagRegistry = {
  readonly workflows: readonly TagEntry[];
  readonly kinds: readonly TagEntry[];
  readonly owners: readonly TagEntry[];
  readonly areas: readonly TagEntry[];
  readonly allCanonical: readonly string[];
};

export const VALID_ROUTES: readonly HumanRoute[] = ['untriaged', 'ai_fix', 'human_decision', 'decided', 'done'];
export const VALID_AI_PRIORITIES: readonly AiPriority[] = ['high', 'normal', 'low'];
export const VALID_OUTCOMES: readonly DecisionOutcome[] = [
  'accepted',
  'fixed_elsewhere',
  'wontfix',
  'duplicate',
  'team_decided',
];

export const SAFE_SEGMENT = /^[a-zA-Z0-9._-]+$/;

export function parseTagsRegistry(repoRoot: string): ParsedTagRegistry {
  const tagsFile = path.join(repoRoot, 'tasks', 'tags');
  const workflows: TagEntry[] = [];
  const kinds: TagEntry[] = [];
  const owners: TagEntry[] = [];
  const areas: TagEntry[] = [];
  const allCanonical: string[] = [];

  if (!fs.existsSync(tagsFile)) {
    return { workflows, kinds, owners, areas, allCanonical };
  }

  for (const rawLine of fs.readFileSync(tagsFile, 'utf8').split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const match = line.match(/^([a-zA-Z0-9_-]+)\s+(.*)$/);
    if (!match) continue;
    const tag = match[1];
    const description = match[2].trim();
    allCanonical.push(tag);
    if (tag === 'ready' || tag === 'work' || tag === 'review') workflows.push({ tag, description });
    else if (tag.startsWith('kind-')) kinds.push({ tag, description });
    else if (tag.startsWith('owner-')) owners.push({ tag, description });
    else areas.push({ tag, description });
  }

  return { workflows, kinds, owners, areas, allCanonical };
}

export function normalizeFinding(raw: Record<string, unknown>): FindingRecord {
  const legacyStatus = typeof raw.status === 'string' ? raw.status : 'new';
  let route: HumanRoute = 'untriaged';
  if (typeof raw.route === 'string' && (VALID_ROUTES as readonly string[]).includes(raw.route)) {
    route = raw.route as HumanRoute;
  } else if (legacyStatus === 'fixed') {
    route = 'done';
  } else if (legacyStatus === 'wontfix') {
    route = 'decided';
  }

  const tags = Array.isArray(raw.tags)
    ? raw.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).map((t) => t.trim())
    : [];

  const record: FindingRecord = {
    id: String(raw.id ?? 'F-000'),
    createdAt: String(raw.createdAt ?? ''),
    player: String(raw.player ?? 'alice'),
    url: String(raw.url ?? ''),
    title: String(raw.title ?? 'Untitled'),
    reportedSeverity: String(raw.reportedSeverity ?? 'medium'),
    steps: String(raw.steps ?? ''),
    expected: String(raw.expected ?? ''),
    actual: String(raw.actual ?? ''),
    screenshots: Array.isArray(raw.screenshots) ? raw.screenshots.filter((s): s is string => typeof s === 'string') : [],
    events: Array.isArray(raw.events) ? (raw.events as FindingRecord['events']) : [],
    status: legacyStatus,
    route,
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    tags,
    ...(typeof raw.owner === 'string' && raw.owner ? { owner: raw.owner } : {}),
    ...(typeof raw.priority === 'string' && (VALID_AI_PRIORITIES as readonly string[]).includes(raw.priority)
      ? { priority: raw.priority as AiPriority }
      : {}),
    ...(typeof raw.tatrPriority === 'number' && Number.isFinite(raw.tatrPriority)
      ? { tatrPriority: Math.max(10, Math.min(90, Math.round(raw.tatrPriority))) }
      : {}),
    ...(typeof raw.decisionOutcome === 'string' && (VALID_OUTCOMES as readonly string[]).includes(raw.decisionOutcome)
      ? { decisionOutcome: raw.decisionOutcome as DecisionOutcome }
      : legacyStatus === 'wontfix'
        ? { decisionOutcome: 'wontfix' as DecisionOutcome }
        : {}),
    ...(typeof raw.decidedAt === 'string' && raw.decidedAt ? { decidedAt: raw.decidedAt } : {}),
    ...(typeof raw.tatrHuid === 'string' && raw.tatrHuid ? { tatrHuid: raw.tatrHuid } : {}),
    ...(typeof raw.tatrExportPath === 'string' && raw.tatrExportPath ? { tatrExportPath: raw.tatrExportPath } : {}),
    ...(Array.isArray(raw.annotations) ? { annotations: raw.annotations as Annotation[] } : {}),
    ...(raw.diagnosis && typeof raw.diagnosis === 'object' ? { diagnosis: raw.diagnosis as FindingDiagnosis } : {}),
  };
  return record;
}

export function loadRunFindings(runsDir: string, runId: string): FindingRecord[] {
  if (!SAFE_SEGMENT.test(runId)) return [];
  const file = path.join(runsDir, runId, 'findings.json');
  if (!fs.existsSync(file)) return [];
  const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as Array<Record<string, unknown>>;
  return raw.map(normalizeFinding);
}

export function saveRunFindings(runsDir: string, runId: string, findings: readonly FindingRecord[]): void {
  const file = path.join(runsDir, runId, 'findings.json');
  fs.writeFileSync(file, JSON.stringify(findings, null, 2));
}

export type AggregatedFinding = FindingRecord & {
  readonly runId: string;
  readonly mission: string;
  readonly startedAt: string;
};

export function loadAllFindings(runsDir: string): AggregatedFinding[] {
  if (!fs.existsSync(runsDir)) return [];
  const dirs = fs
    .readdirSync(runsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && SAFE_SEGMENT.test(d.name))
    .map((d) => d.name)
    .sort()
    .reverse();

  const all: AggregatedFinding[] = [];
  for (const runId of dirs) {
    const metaPath = path.join(runsDir, runId, 'meta.json');
    const meta = fs.existsSync(metaPath)
      ? (JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Record<string, unknown>)
      : {};
    const mission = String(meta.mission ?? 'exploratory');
    const startedAt = String(meta.startedAt ?? '');
    for (const f of loadRunFindings(runsDir, runId)) {
      all.push({ ...f, runId, mission, startedAt });
    }
  }
  return all;
}

const AI_PRIORITY_ORDER: Record<AiPriority, number> = { high: 0, normal: 1, low: 2 };
const DIAG_SEV_ORDER: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };

export function sortQueueFindings(items: readonly AggregatedFinding[], route: HumanRoute): AggregatedFinding[] {
  return [...items]
    .filter((f) => f.route === route)
    .sort((a, b) => {
      if (route === 'ai_fix') {
        const pa = AI_PRIORITY_ORDER[a.priority ?? 'normal'];
        const pb = AI_PRIORITY_ORDER[b.priority ?? 'normal'];
        if (pa !== pb) return pa - pb;
      } else if (route === 'human_decision') {
        const pa = a.tatrPriority ?? 60;
        const pb = b.tatrPriority ?? 60;
        if (pa !== pb) return pb - pa;
      }
      const sa = DIAG_SEV_ORDER[a.diagnosis?.severity ?? a.reportedSeverity] ?? 9;
      const sb = DIAG_SEV_ORDER[b.diagnosis?.severity ?? b.reportedSeverity] ?? 9;
      if (sa !== sb) return sa - sb;
      return b.runId.localeCompare(a.runId) || a.id.localeCompare(b.id);
    });
}

export function formatQueueMarkdown(items: readonly AggregatedFinding[], route: HumanRoute, qaRoot: string): string {
  const title =
    route === 'ai_fix'
      ? '# Bug Studio — AI Fix Queue'
      : route === 'human_decision'
        ? '# Bug Studio — Human Decision Queue (tatr)'
        : `# Bug Studio — Queue (${route})`;

  if (!items.length) {
    return `${title}\n\nNo findings currently routed to \`${route}\`.\n`;
  }

  const lines: string[] = [
    title,
    '',
    `Generated: ${new Date().toISOString()} · Total items: ${items.length}`,
    '',
    route === 'ai_fix'
      ? '> Instructions for AI fix pass: Follow `AGENTS.md` (read `srcs/md/` contracts first, keep fixes subtractive, no `try/catch` in logic, validate once at boundaries, run build & tests). Respect each item\'s Human Pass notes and constraints below.'
      : '> Each item below requires a human/architectural decision and should be tracked with a targeted `tatr` task for its assigned owner.',
    '',
  ];

  for (const [idx, f] of items.entries()) {
    const d = f.diagnosis;
    const priorityTag =
      route === 'ai_fix'
        ? `priority: ${f.priority ?? 'normal'}`
        : route === 'human_decision'
          ? `owner: ${f.owner ?? 'unassigned'} · tatr-priority: ${f.tatrPriority ?? 60}`
          : '';
    lines.push(`## ${idx + 1}. [${f.runId}/${f.id}] ${f.title}`);
    lines.push(`- **Mission:** \`${f.mission}\` | **Route:** \`${f.route}\`${priorityTag ? ` | **${priorityTag}**` : ''}`);
    if (d) {
      lines.push(`- **Diagnosis:** \`${d.classification}\` / \`${d.severity}\`${d.contractRef ? ` · Contract: \`${d.contractRef}\`` : ''}`);
    }
    if (f.tags.length) {
      lines.push(`- **Tags:** ${f.tags.map((t) => `\`${t}\``).join(', ')}`);
    }
    if (f.tatrHuid) {
      lines.push(`- **Linked tatr HUID:** \`${f.tatrHuid}\``);
    } else if (f.tatrExportPath) {
      lines.push(`- **Staged tatr Export:** \`${f.tatrExportPath}\``);
    }
    if (f.notes.trim()) {
      lines.push(`- **Human Pass Notes:** ${f.notes.trim()}`);
    }
    lines.push(`- **Steps:** ${f.steps}`);
    lines.push(`- **Expected:** ${f.expected}`);
    lines.push(`- **Actual:** ${f.actual}`);
    if (d) {
      lines.push(`- **Root Cause:** ${d.rootCause}`);
      if (d.files.length) lines.push(`- **Files:** ${d.files.map((p) => `\`${p}\``).join(', ')}`);
      lines.push(`- **Suggested Fix:** ${d.suggestedFix}`);
    }
    if (f.screenshots.length) {
      const shotPaths = f.screenshots.map((s) => path.join(qaRoot, 'runs', f.runId, 'screenshots', s));
      lines.push(`- **Screenshots:** ${shotPaths.map((p) => `\`${p}\``).join(', ')}`);
    }
    if (f.annotations?.length) {
      const callouts = f.annotations
        .map((a) => `${a.screenshot} [${a.kind}${a.label ? `: ${a.label}` : ''}]`)
        .join('; ');
      lines.push(`- **Visual Callouts:** ${callouts}`);
    }
    lines.push('');
  }

  return `${lines.join('\n').trim()}\n`;
}

export type TatrCreationResult =
  | { readonly ok: true; readonly mode: 'created'; readonly huid: string; readonly taskPath: string }
  | { readonly ok: true; readonly mode: 'staged'; readonly scriptPath: string; readonly markdownPath: string; readonly command: string };

function shellQuote(arg: string): string {
  return `'${arg.replace(/'/g, `'\\''`)}'`;
}

function buildTatrBody(f: FindingRecord, runId: string, mission: string, customTags: readonly string[]): string {
  const d = f.diagnosis;
  const lines: string[] = [];
  lines.push('## Decision Context (Human Pass)');
  lines.push('');
  lines.push(f.notes.trim() || 'Needs team/owner decision on scope, architecture, or contract reconciliation.');
  lines.push('');
  if (customTags.length) {
    lines.push(`Context tags: ${customTags.map((t) => `\`${t}\``).join(', ')}`);
    lines.push('');
  }
  lines.push('## QA Evidence');
  lines.push('');
  lines.push(`- **QA Run / Finding:** \`${runId}/${f.id}\` (mission \`${mission}\`)`);
  lines.push(`- **Observed:** ${f.actual}`);
  lines.push(`- **Expected:** ${f.expected}`);
  lines.push(`- **Repro Steps:** ${f.steps}`);
  if (f.screenshots.length) {
    lines.push(`- **Screenshots:** ${f.screenshots.map((s) => `\`.scratch/ux-qa/runs/${runId}/screenshots/${s}\``).join(', ')}`);
  }
  if (d) {
    lines.push('');
    lines.push('## Diagnosis Pass');
    lines.push('');
    lines.push(`- **Classification / Severity:** \`${d.classification}\` / \`${d.severity}\``);
    if (d.contractRef) lines.push(`- **Contract:** \`${d.contractRef}\``);
    if (d.files.length) lines.push(`- **Code Pointers:** ${d.files.map((p) => `\`${p}\``).join(', ')}`);
    lines.push(`- **Root Cause:** ${d.rootCause}`);
    lines.push(`- **Suggested Direction:** ${d.suggestedFix}`);
  }
  lines.push('');
  return lines.join('\n');
}

export function createOrStageTatrTask(params: {
  readonly repoRoot: string;
  readonly qaRoot: string;
  readonly runId: string;
  readonly mission: string;
  readonly finding: FindingRecord;
}): TatrCreationResult {
  const { repoRoot, qaRoot, runId, mission, finding } = params;
  const registry = parseTagsRegistry(repoRoot);
  const canonicalSet = new Set(registry.allCanonical);

  const priority = Math.max(10, Math.min(90, Math.round(finding.tatrPriority ?? 60)));
  const ownerTag = finding.owner && canonicalSet.has(finding.owner) ? finding.owner : undefined;
  const canonicalTags: string[] = ['ready'];
  if (ownerTag) canonicalTags.push(ownerTag);

  const customTags: string[] = [];
  for (const t of finding.tags) {
    if (t === 'ready' || t === 'work' || t === 'review' || t.startsWith('owner-')) continue;
    if (canonicalSet.has(t)) {
      if (!canonicalTags.includes(t)) canonicalTags.push(t);
    } else {
      customTags.push(t);
    }
  }
  if (!canonicalTags.some((t) => t.startsWith('kind-'))) {
    const defaultKind = finding.diagnosis?.classification === 'contract_violation' ? 'kind-docs' : 'kind-fix';
    if (canonicalSet.has(defaultKind)) canonicalTags.push(defaultKind);
  }

  const creatorLogin = process.env.USER || 'jyniemit';
  const taskTitle = `${finding.title.replace(/\s+/g, ' ').trim()} (${runId}/${finding.id})`.slice(0, 120);
  const bodyMarkdown = buildTatrBody(finding, runId, mission, customTags);

  const tatrArgs: string[] = ['new', '-s', creatorLogin, '-p', String(priority)];
  for (const tag of canonicalTags) tatrArgs.push('-t', tag);
  tatrArgs.push(taskTitle);

  // Check if `tatr` is installed and executable
  let tatrBin: string | null = null;
  try {
    const resolved = execFileSync('which', ['tatr'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (resolved) tatrBin = resolved;
  } catch {
    tatrBin = null;
  }

  if (tatrBin) {
    const tasksDir = path.join(repoRoot, 'tasks');
    const before = new Set(fs.existsSync(tasksDir) ? fs.readdirSync(tasksDir) : []);
    const stdout = execFileSync(tatrBin, tatrArgs, { cwd: repoRoot, encoding: 'utf8' });
    const after = fs.existsSync(tasksDir) ? fs.readdirSync(tasksDir) : [];
    const createdDir = after.find((name) => !before.has(name) && fs.statSync(path.join(tasksDir, name)).isDirectory());
    const huidMatch = stdout.match(/\b(\d{8}-\d{6}(?:-[a-zA-Z0-9_-]+)?)\b/);
    const huid = createdDir ?? huidMatch?.[1] ?? 'created';
    const taskPath = createdDir ? path.join(tasksDir, createdDir, 'TASK.md') : '';
    if (taskPath && fs.existsSync(taskPath)) {
      const existing = fs.readFileSync(taskPath, 'utf8').replace(/\n+No description\.\s*$/, '').trimEnd();
      fs.writeFileSync(taskPath, `${existing}\n\n${bodyMarkdown}`);
    }
    return { ok: true, mode: 'created', huid, taskPath };
  }

  // Fallback: stage a clean, runnable script + Markdown body in .scratch/ux-qa/exports/
  const exportsDir = path.join(qaRoot, 'exports');
  fs.mkdirSync(exportsDir, { recursive: true });
  const slug = `${runId}-${finding.id}`;
  const markdownPath = path.join(exportsDir, `tatr-${slug}.md`);
  const scriptPath = path.join(exportsDir, `create-tatr-${slug}.sh`);
  const cmdLine = `tatr ${tatrArgs.map(shellQuote).join(' ')}`;

  fs.writeFileSync(markdownPath, `# ${taskTitle}\n\n${bodyMarkdown}`);
  const script = `#!/usr/bin/env bash
set -Eeuo pipefail
cd ${shellQuote(repoRoot)}
BEFORE="$(ls tasks/)"
${cmdLine}
AFTER="$(ls tasks/)"
NEW_DIR="$(comm -13 <(printf '%s\\n' "$BEFORE" | sort) <(printf '%s\\n' "$AFTER" | sort) | head -n 1)"
if [ -n "$NEW_DIR" ] && [ -f "tasks/$NEW_DIR/TASK.md" ]; then
  printf '\\n' >> "tasks/$NEW_DIR/TASK.md"
  tail -n +3 ${shellQuote(markdownPath)} >> "tasks/$NEW_DIR/TASK.md"
  echo "Created and populated tasks/$NEW_DIR/TASK.md"
fi
`;
  fs.writeFileSync(scriptPath, script, { mode: 0o755 });
  return {
    ok: true,
    mode: 'staged',
    scriptPath: path.relative(repoRoot, scriptPath),
    markdownPath: path.relative(repoRoot, markdownPath),
    command: cmdLine,
  };
}

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as engine from '../../core/game-engine/index';
import type {
  CreatorDraft,
  EdgeRole,
  FinalDrawing,
  Point,
  ProjectionKind,
  SavedChallenge,
  Stroke,
} from '../../core/game-engine/index';
import { Button } from './components/ui/Button';
import { Card } from './components/ui/Card';

const DEFAULT_SAVED: SavedChallenge = {
  draft: {
    sourceVersion: 1, challengeId: 'practice-cube-01',
    cube: { cubeId: 'cube-01', center: { x: 0, y: 0, z: 0 }, size: 1, rotationDegrees: { x: 0, y: 0, z: 0 } },
    camera: { orbitDegrees: { yaw: 35, pitch: 18 }, distance: 4, fieldOfViewDegrees: 48, projection: 'perspective' },
    referenceFaceId: 'x:1',
    roles: { 'x:0:0': 'target', 'x:0:1': 'target', 'x:1:0': 'reference', 'x:1:1': 'reference', 'y:0:0': 'target', 'y:0:1': 'reference', 'y:1:0': 'hidden', 'y:1:1': 'hidden', 'z:0:0': 'target', 'z:0:1': 'reference', 'z:1:0': 'hidden', 'z:1:1': 'hidden' },
    hitTolerance: 0.005,
  },
  challenge: {
    challengeVersion: 2, challengeId: 'practice-cube-01', projection: 'perspective', referenceFaceId: 'x:1', hitTolerance: 0.005, completionThreshold: 0.8,
    edges: [
      { id: 'reference-top', role: 'reference', points: [{ x: 0.28, y: 0.28 }, { x: 0.62, y: 0.28 }] },
      { id: 'reference-right', role: 'reference', points: [{ x: 0.62, y: 0.28 }, { x: 0.62, y: 0.62 }] },
      { id: 'reference-bottom', role: 'reference', points: [{ x: 0.62, y: 0.62 }, { x: 0.28, y: 0.62 }] },
      { id: 'reference-left', role: 'reference', points: [{ x: 0.28, y: 0.62 }, { x: 0.28, y: 0.28 }] },
      { id: 'target-top-right', role: 'target', points: [{ x: 0.62, y: 0.28 }, { x: 0.78, y: 0.18 }] },
      { id: 'target-right-back', role: 'target', points: [{ x: 0.62, y: 0.62 }, { x: 0.78, y: 0.52 }] },
      { id: 'target-bottom-back', role: 'target', points: [{ x: 0.78, y: 0.52 }, { x: 0.78, y: 0.18 }] },
      { id: 'target-top-back', role: 'target', points: [{ x: 0.28, y: 0.28 }, { x: 0.44, y: 0.18 }] },
      { id: 'hidden-1', role: 'hidden', points: [{ x: 0.28, y: 0.62 }, { x: 0.44, y: 0.52 }] },
      { id: 'hidden-2', role: 'hidden', points: [{ x: 0.44, y: 0.18 }, { x: 0.78, y: 0.18 }] },
      { id: 'hidden-3', role: 'hidden', points: [{ x: 0.44, y: 0.52 }, { x: 0.78, y: 0.52 }] },
      { id: 'hidden-4', role: 'hidden', points: [{ x: 0.44, y: 0.18 }, { x: 0.44, y: 0.52 }] },
    ],
  },
};

type Result = engine.GameResult['players'][number];
type ImportResult = { readonly ok: true; readonly record: SavedChallenge } | { readonly ok: false; readonly error: string };

const EDGE_IDS = ['x:0:0', 'x:0:1', 'x:1:0', 'x:1:1', 'y:0:0', 'y:0:1', 'y:1:0', 'y:1:1', 'z:0:0', 'z:0:1', 'z:1:0', 'z:1:1'] as const;
const FACE_IDS = ['x:0', 'x:1', 'y:0', 'y:1', 'z:0', 'z:1'] as const;
const FACE_EDGES: Readonly<Record<string, readonly string[]>> = {
  'x:0': ['y:0:0', 'y:1:0', 'z:0:0', 'z:1:0'],
  'x:1': ['y:0:1', 'y:1:1', 'z:0:1', 'z:1:1'],
  'y:0': ['x:0:0', 'x:1:0', 'z:0:0', 'z:0:1'],
  'y:1': ['x:0:1', 'x:1:1', 'z:1:0', 'z:1:1'],
  'z:0': ['x:0:0', 'x:1:0', 'y:0:0', 'y:1:0'],
  'z:1': ['x:0:1', 'x:1:1', 'y:0:1', 'y:1:1'],
};
const DEFAULT_ROLES = Object.fromEntries(EDGE_IDS.map((id) => [id, FACE_EDGES['x:1'].includes(id) ? 'reference' : 'target'])) as Record<string, EdgeRole>;
const CREATOR_START: CreatorDraft = {
  sourceVersion: 1,
  challengeId: 'my-cube-challenge',
  cube: { cubeId: 'cube-01', center: { x: 0, y: 0, z: 0 }, size: 2, rotationDegrees: { x: 0, y: 0, z: 0 } },
  camera: { orbitDegrees: { yaw: 35, pitch: 18 }, distance: 4, fieldOfViewDegrees: 75, projection: 'perspective' },
  referenceFaceId: 'x:1',
  roles: DEFAULT_ROLES,
  hitTolerance: 0.005,
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isProjection = (value: unknown): value is ProjectionKind => value === 'orthographic' || value === 'perspective' || value === 'curvilinear_fisheye';
const isRole = (value: unknown): value is EdgeRole => value === 'reference' || value === 'target' || value === 'hidden';
const isPoint = (value: unknown): boolean => isRecord(value) && isFiniteNumber(value.x) && value.x >= 0 && value.x <= 1 && isFiniteNumber(value.y) && value.y >= 0 && value.y <= 1;

function validateSavedChallenge(value: unknown): ImportResult {
  if (!isRecord(value) || !isRecord(value.draft) || !isRecord(value.challenge)) {
    return { ok: false, error: 'Record must contain both draft and challenge objects.' };
  }
  const { draft, challenge } = value;
  const cube = draft.cube;
  const camera = draft.camera;
  const orbit = isRecord(camera) ? camera.orbitDegrees : undefined;
  const center = isRecord(cube) ? cube.center : undefined;
  const rotation = isRecord(cube) ? cube.rotationDegrees : undefined;
  const roles = draft.roles;
  if (
    draft.sourceVersion !== 1 || typeof draft.challengeId !== 'string' || !draft.challengeId
    || !isRecord(cube) || typeof cube.cubeId !== 'string'
    || !isRecord(center) || !isFiniteNumber(center.x) || !isFiniteNumber(center.y) || !isFiniteNumber(center.z)
    || !isFiniteNumber(cube.size)
    || !isRecord(rotation) || !isFiniteNumber(rotation.x) || !isFiniteNumber(rotation.y) || !isFiniteNumber(rotation.z)
    || !isRecord(camera) || !isRecord(orbit) || !isFiniteNumber(orbit.yaw) || !isFiniteNumber(orbit.pitch)
    || !isFiniteNumber(camera.distance) || !isFiniteNumber(camera.fieldOfViewDegrees) || !isProjection(camera.projection)
    || typeof draft.referenceFaceId !== 'string' || !draft.referenceFaceId
    || !isRecord(roles) || !Object.values(roles).every(isRole) || !EDGE_IDS.every((id) => isRole(roles[id]))
    || !isFiniteNumber(draft.hitTolerance)
  ) {
    return { ok: false, error: 'Draft is incomplete or has invalid values.' };
  }
  if (
    challenge.challengeVersion !== 2 || typeof challenge.challengeId !== 'string' || !challenge.challengeId
    || challenge.challengeId !== draft.challengeId || !isProjection(challenge.projection)
    || typeof challenge.referenceFaceId !== 'string' || !challenge.referenceFaceId
    || !isFiniteNumber(challenge.hitTolerance) || challenge.hitTolerance <= 0
    || challenge.completionThreshold !== 0.8 || !Array.isArray(challenge.edges) || challenge.edges.length === 0
  ) {
    return { ok: false, error: 'Challenge metadata is incomplete or invalid.' };
  }
  if (!challenge.edges.every((edge) => isRecord(edge) && typeof edge.id === 'string' && edge.id.length > 0 && isRole(edge.role) && Array.isArray(edge.points) && edge.points.length >= 2 && edge.points.every(isPoint))) {
    return { ok: false, error: 'Challenge edges must contain normalized point paths.' };
  }
  if (!challenge.edges.some((edge) => isRecord(edge) && edge.role === 'reference') || !challenge.edges.some((edge) => isRecord(edge) && edge.role === 'target')) {
    return { ok: false, error: 'Challenge needs reference and target paths.' };
  }
  return { ok: true, record: value as unknown as SavedChallenge };
}

function normalizedPoint(event: React.PointerEvent<SVGSVGElement>, surface: SVGSVGElement): Point {
  const bounds = surface.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)),
    y: Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height)),
  };
}

const pointsToString = (points: readonly Point[]): string => points.map((point) => `${point.x},${point.y}`).join(' ');

export function LocalTools({ onBack }: { readonly onBack: () => void }) {
  const [tab, setTab] = useState<'solo' | 'creator'>('solo');
  const [draft, setDraft] = useState<CreatorDraft>(CREATOR_START);
  const [record, setRecord] = useState<SavedChallenge>(DEFAULT_SAVED);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');
  const [strokes, setStrokes] = useState<readonly Stroke[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [result, setResult] = useState<Result | undefined>();
  const surfaceRef = useRef<SVGSVGElement | null>(null);
  const activeStroke = useRef<number | undefined>(undefined);
  const edgeRefs = useRef<Record<string, SVGPolylineElement | null>>({});
  const [edgeLabelPositions, setEdgeLabelPositions] = useState<Record<string, Point>>({});
  const [lastValidEdges, setLastValidEdges] = useState<engine.Challenge['edges'] | undefined>();

  const compiled = engine.compileChallenge(draft);
  useEffect(() => { if (compiled.ok) setLastValidEdges(compiled.challenge.edges); }, [draft]);
  useLayoutEffect(() => {
    if (!compiled.ok) {
      setEdgeLabelPositions({});
      return;
    }
    const entries = compiled.challenge.edges.map((edge) => {
      const path = edgeRefs.current[edge.id];
      if (!path) return [edge.id, undefined] as const;
      const midpoint = path.getPointAtLength(path.getTotalLength() / 2);
      return [edge.id, { x: midpoint.x, y: midpoint.y }] as const;
    }).filter((entry): entry is readonly [string, Point] => entry[1] !== undefined);
    setEdgeLabelPositions(Object.fromEntries(entries));
  }, [draft, compiled.ok, tab]);

  const startStroke = (event: React.PointerEvent<SVGSVGElement>) => {
    const surface = surfaceRef.current;
    if (!surface) return;
    surface.setPointerCapture(event.pointerId);
    setResult(undefined);
    setDrawing(true);
    activeStroke.current = strokes.length;
    setStrokes((current) => [...current, { points: [normalizedPoint(event, surface)] }]);
  };

  const moveStroke = (event: React.PointerEvent<SVGSVGElement>) => {
    const surface = surfaceRef.current;
    if (!surface || !drawing || activeStroke.current === undefined) return;
    const nextPoint = normalizedPoint(event, surface);
    setStrokes((current) => current.map((stroke, index) => (
      index === activeStroke.current ? { points: [...stroke.points, nextPoint] } : stroke
    )));
  };

  const endStroke = () => {
    setDrawing(false);
    activeStroke.current = undefined;
  };

  const loadImported = () => {
    void Promise.resolve(importText).then((raw) => validateSavedChallenge(JSON.parse(raw) as unknown))
      .catch(() => ({ ok: false as const, error: 'Paste valid JSON before loading the challenge.' }))
      .then((parsed) => {
        if (!parsed.ok) {
          setImportError(parsed.error);
          return;
        }
        setRecord(parsed.record);
        setImportError('');
        setStrokes([]);
        setResult(undefined);
      });
  };

  const judgeSolo = () => {
    const finalDrawing: FinalDrawing = { inputVersion: 1, strokes };
    const judged = engine.evaluateGame({
      inputVersion: 1,
      challenge: record.challenge,
      entries: [{ participantId: 'solo', drawing: finalDrawing, elapsedMs: 0 }],
    });
    setResult(judged.players[0]);
  };

  const previewEdges = compiled.ok
    ? compiled.challenge.edges
    : lastValidEdges?.map((edge) => ({ ...edge, role: draft.roles[edge.id] ?? edge.role }));

  return (
    <section className="mx-auto max-w-6xl space-y-4 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button type="button" variant={tab === 'solo' ? 'primary' : 'secondary'} size="sm" onClick={() => setTab('solo')}>
            Solo Practice (Local)
          </Button>
          <Button type="button" variant={tab === 'creator' ? 'primary' : 'secondary'} size="sm" onClick={() => setTab('creator')}>
            Creator Studio (Local)
          </Button>
        </div>
        <Button type="button" variant="secondary" size="sm" onClick={onBack}>
          Back to Arena
        </Button>
      </div>

      {tab === 'solo' ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px]">
          <Card className="p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-foreground">
                  Solo Practice · {record.challenge.challengeId}
                </h2>
                <p className="text-xs text-muted">
                  Local-only evaluator ({record.challenge.projection.replace('_', ' ')}). Nothing leaves this browser.
                </p>
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" size="sm" disabled={strokes.length === 0} onClick={() => { setStrokes([]); setResult(undefined); }}>
                  Clear
                </Button>
                <Button type="button" variant="primary" size="sm" disabled={strokes.length === 0} onClick={judgeSolo}>
                  Judge drawing
                </Button>
              </div>
            </div>

            <svg
              ref={surfaceRef}
              viewBox="0 0 1 1"
              role="img"
              aria-label="Solo practice drawing canvas"
              onPointerDown={startStroke}
              onPointerMove={moveStroke}
              onPointerUp={endStroke}
              onPointerCancel={endStroke}
              className="mx-auto block aspect-square w-full max-w-[520px] rounded-xl border border-border bg-background touch-none cursor-crosshair"
            >
              {record.challenge.edges.filter((edge) => edge.role === 'reference').map((edge) => (
                <polyline key={edge.id} points={pointsToString(edge.points)} fill="none" stroke="var(--secondary)" strokeWidth="0.01" strokeLinecap="round" />
              ))}
              {result && record.challenge.edges.filter((edge) => edge.role === 'target').map((edge) => (
                <polyline key={edge.id} points={pointsToString(edge.points)} fill="none" stroke="var(--muted)" strokeDasharray="0.015 0.012" strokeWidth="0.005" />
              ))}
              {strokes.map((stroke, strokeIndex) => (
                result ? (
                  <g key={strokeIndex}>
                    {stroke.points.slice(1).map((point, pointIndex) => {
                      const prev = stroke.points[pointIndex];
                      const outcome = result.feedback.strokes[strokeIndex]?.outcomes[pointIndex + 1];
                      return (
                        <line
                          key={pointIndex}
                          x1={prev.x}
                          y1={prev.y}
                          x2={point.x}
                          y2={point.y}
                          stroke={outcome === 'on_target' ? '#2dd4bf' : '#fb7185'}
                          strokeWidth="0.01"
                          strokeLinecap="round"
                        />
                      );
                    })}
                  </g>
                ) : (
                  <polyline key={strokeIndex} points={pointsToString(stroke.points)} fill="none" stroke="var(--primary)" strokeWidth="0.01" strokeLinecap="round" />
                )
              ))}
            </svg>
          </Card>

          <div className="space-y-4">
            <Card className="p-5">
              <h3 className="font-display text-sm font-bold text-foreground">Feedback</h3>
              {result ? (
                <div className="mt-3 space-y-3">
                  <div className="font-display text-4xl font-extrabold text-emerald-400">
                    {Math.round(result.score)}%
                  </div>
                  <ul className="space-y-1.5 text-xs">
                    {result.feedback.targets.map((target) => (
                      <li key={target.edgeId} className="flex justify-between border-b border-border/50 pb-1">
                        <span className="text-muted">{target.edgeId}</span>
                        <span className={target.meetsThreshold ? 'text-emerald-400' : 'text-amber-400'}>
                          {Math.round(target.coverage * 100)}%
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="mt-2 text-xs text-muted">
                  Sketch the missing edges, then press Judge drawing.
                </p>
              )}
            </Card>

            <Card className="p-5 space-y-2">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-foreground">
                Import SavedChallenge JSON
              </h3>
              <textarea
                rows={4}
                value={importText}
                onChange={(event) => setImportText(event.target.value)}
                placeholder="Paste SavedChallenge JSON…"
                className="w-full rounded-lg border border-border bg-background p-2 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
              />
              <div className="flex gap-2">
                <Button type="button" variant="primary" size="sm" disabled={!importText.trim()} onClick={loadImported}>
                  Load JSON
                </Button>
                <Button type="button" variant="secondary" size="sm" onClick={() => { setImportText(''); setImportError(''); }}>
                  Clear
                </Button>
              </div>
              {importError && <p role="alert" className="text-xs text-red-400">{importError}</p>}
            </Card>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-foreground">Creator Preview</h2>
              <span className={`font-mono text-xs ${compiled.ok ? 'text-emerald-400' : 'text-red-400'}`}>
                {compiled.ok ? 'Valid draft' : compiled.error}
              </span>
            </div>

            {previewEdges && (
              <svg viewBox="0 0 1 1" className="mx-auto block aspect-square w-full max-w-[460px] rounded-xl border border-border bg-background">
                {previewEdges.map((edge) => {
                  const pos = compiled.ok ? edgeLabelPositions[edge.id] : undefined;
                  return (
                    <g key={edge.id}>
                      <polyline ref={(node) => { edgeRefs.current[edge.id] = node; }} points={pointsToString(edge.points)} className={`creator-edge role-${edge.role}`} />
                      {pos && (
                        <text x={pos.x} y={pos.y} fontSize="0.026" textAnchor="middle" dominantBaseline="central" className={`creator-edge-label role-${edge.role}`}>
                          {edge.id}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            )}

            <div className="flex flex-wrap gap-2">
              {compiled.ok && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setRecord({ draft, challenge: compiled.challenge });
                    setStrokes([]);
                    setResult(undefined);
                    setTab('solo');
                  }}
                >
                  Open in Solo Practice
                </Button>
              )}
              <Button type="button" variant="secondary" size="sm" onClick={() => setDraft(CREATOR_START)}>
                Reset Draft
              </Button>
            </div>
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="font-display text-base font-bold text-foreground">Scene Controls</h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="block">
                <span className="text-muted">Yaw°</span>
                <input type="number" value={draft.camera.orbitDegrees.yaw} onChange={(event) => setDraft({ ...draft, camera: { ...draft.camera, orbitDegrees: { ...draft.camera.orbitDegrees, yaw: Number(event.target.value) } } })} className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 text-foreground" />
              </label>
              <label className="block">
                <span className="text-muted">Pitch°</span>
                <input type="number" value={draft.camera.orbitDegrees.pitch} onChange={(event) => setDraft({ ...draft, camera: { ...draft.camera, orbitDegrees: { ...draft.camera.orbitDegrees, pitch: Number(event.target.value) } } })} className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 text-foreground" />
              </label>
              <label className="block">
                <span className="text-muted">Distance</span>
                <input type="number" step="0.1" value={draft.camera.distance} onChange={(event) => setDraft({ ...draft, camera: { ...draft.camera, distance: Number(event.target.value) } })} className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 text-foreground" />
              </label>
              <label className="block">
                <span className="text-muted">FOV°</span>
                <input type="number" value={draft.camera.fieldOfViewDegrees} onChange={(event) => setDraft({ ...draft, camera: { ...draft.camera, fieldOfViewDegrees: Number(event.target.value) } })} className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 text-foreground" />
              </label>
              <label className="block">
                <span className="text-muted">Projection</span>
                <select value={draft.camera.projection} onChange={(event) => setDraft({ ...draft, camera: { ...draft.camera, projection: event.target.value as ProjectionKind } })} className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 text-foreground">
                  <option value="orthographic">Orthographic</option>
                  <option value="perspective">Perspective</option>
                  <option value="curvilinear_fisheye">Curvilinear fisheye</option>
                </select>
              </label>
              <label className="block">
                <span className="text-muted">Reference face</span>
                <select value={draft.referenceFaceId} onChange={(event) => setDraft({ ...draft, referenceFaceId: event.target.value })} className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 text-foreground">
                  {FACE_IDS.map((face) => <option key={face} value={face}>{face}</option>)}
                </select>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-border pt-3 text-xs">
              {EDGE_IDS.map((edgeId) => (
                <label key={edgeId} className="flex items-center justify-between gap-2">
                  <span className="font-mono text-muted">{edgeId}</span>
                  <select
                    value={draft.roles[edgeId]}
                    onChange={(event) => setDraft({ ...draft, roles: { ...draft.roles, [edgeId]: event.target.value as EdgeRole } })}
                    className="rounded border border-border bg-background px-2 py-1 text-foreground"
                  >
                    <option value="reference">Reference</option>
                    <option value="target">Target</option>
                    <option value="hidden">Hidden</option>
                  </select>
                </label>
              ))}
            </div>
          </Card>
        </div>
      )}
    </section>
  );
}

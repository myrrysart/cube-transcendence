import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Sliders, Sparkles } from 'lucide-react';
import type { FinalDrawing, Point, Stroke } from '../../core/game-engine';
import {
  CHALLENGE_PROJECTION_LABELS,
  CHALLENGE_PROJECTIONS,
  CHALLENGE_STYLE_INFO,
  CHALLENGE_STYLES,
  type ChallengeProjectionFilter,
  type ChallengeStyleFilter,
  type RoomView,
} from '../../core/protocol';
import { api } from './api';
import { Badge } from './components/ui/Badge';
import { Button } from './components/ui/Button';
import { useTheme } from './theme/ThemeContext';

const CANVAS_SIZE = 720;
const MAX_STROKES = 256;
const MAX_POINTS_PER_STROKE = 4096;
const MAX_TOTAL_POINTS = 16384;

function getThemePrimaryColor(): string {
  return getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#ff2d95';
}

function getNormalizedPoint(event: PointerEvent<HTMLCanvasElement>): Point {
  const rect = event.currentTarget.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
    y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
  };
}

function drawStroke(context: CanvasRenderingContext2D, stroke: Stroke): void {
  if (stroke.points.length === 0) return;
  context.beginPath();
  context.strokeStyle = getThemePrimaryColor();
  context.lineWidth = 4;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  const first = stroke.points[0];
  context.moveTo(first.x * CANVAS_SIZE, first.y * CANVAS_SIZE);
  if (stroke.points.length === 1) {
    context.lineTo(first.x * CANVAS_SIZE + 0.1, first.y * CANVAS_SIZE + 0.1);
  }
  for (const point of stroke.points.slice(1)) {
    context.lineTo(point.x * CANVAS_SIZE, point.y * CANVAS_SIZE);
  }
  context.stroke();
}

function getTimeLeft(endsAt: string, now: number): number {
  return Math.max(0, Math.ceil((Date.parse(endsAt) - now) / 1000));
}

function totalPointCount(strokes: readonly Stroke[]): number {
  return strokes.reduce((sum, stroke) => sum + stroke.points.length, 0);
}

export function BackendGameArena({
  room,
  currentUserId,
  onReadyChange,
  onSettingsChange,
  onStart,
  onLeave,
  onOpenProfile,
}: {
  readonly room: RoomView;
  readonly currentUserId: string;
  readonly onReadyChange: (ready: boolean) => Promise<void>;
  readonly onSettingsChange: (style: ChallengeStyleFilter, projection: ChallengeProjectionFilter) => Promise<void>;
  readonly onStart: () => Promise<void>;
  readonly onLeave: () => Promise<void>;
  readonly onOpenProfile: (userId: string) => void;
}) {
  const { theme } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const activeStrokeRef = useRef<Point[] | null>(null);
  const submissionLockRef = useRef(false);

  const [strokes, setStrokes] = useState<readonly Stroke[]>([]);
  const [now, setNow] = useState(Date.now());
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');

  const prompt = room.prompt;
  const publication = room.publication;
  const finished = publication?.status === 'complete' ? publication : null;
  const myMember = room.members.find((member) => member.userId === currentUserId);
  const isHost = room.hostId === currentUserId;
  const allReady = room.members.length > 0 && room.members.every((member) => member.ready);
  const activeRound = Boolean(prompt && !finished);

  const startsAt = prompt ? Date.parse(prompt.startsAt) : 0;
  const endsAt = prompt ? Date.parse(prompt.endsAt) : 0;
  const roundStarted = Boolean(prompt && now >= startsAt);
  const roundEnded = Boolean(prompt && now >= endsAt);
  const timeLeft = prompt ? getTimeLeft(prompt.endsAt, now) : 0;
  const canDraw = Boolean(activeRound && roundStarted && !roundEnded && !submitted && !submitting);

  const selectedStyleLabel = room.challengeStyle === 'any'
    ? 'Any style'
    : CHALLENGE_STYLE_INFO[room.challengeStyle].label;
  const selectedProjectionLabel = room.challengeProjection === 'any'
    ? 'Any projection'
    : CHALLENGE_PROJECTION_LABELS[room.challengeProjection];

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    strokesRef.current = [];
    activeStrokeRef.current = null;
    setStrokes([]);
    setSubmitted(false);
    setSubmitting(false);
    submissionLockRef.current = false;
    setError('');
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (context && canvas) context.clearRect(0, 0, canvas.width, canvas.height);
  }, [prompt?.roundId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!context || !canvas) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    for (const stroke of strokes) drawStroke(context, stroke);
  }, [strokes, theme, prompt?.roundId]);

  function startDrawing(event: PointerEvent<HTMLCanvasElement>): void {
    if (!canDraw) return;
    if (strokesRef.current.length >= MAX_STROKES || totalPointCount(strokesRef.current) >= MAX_TOTAL_POINTS) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = getNormalizedPoint(event);
    activeStrokeRef.current = [point];
    const context = event.currentTarget.getContext('2d');
    if (context) drawStroke(context, { points: [point] });
  }

  function continueDrawing(event: PointerEvent<HTMLCanvasElement>): void {
    const activeStroke = activeStrokeRef.current;
    if (!activeStroke || !canDraw) return;
    if (
      activeStroke.length >= MAX_POINTS_PER_STROKE
      || totalPointCount(strokesRef.current) + activeStroke.length >= MAX_TOTAL_POINTS
    ) {
      return;
    }
    const point = getNormalizedPoint(event);
    const previous = activeStroke[activeStroke.length - 1];
    activeStroke.push(point);
    const context = event.currentTarget.getContext('2d');
    if (!context) return;
    context.beginPath();
    context.strokeStyle = getThemePrimaryColor();
    context.lineWidth = 4;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.moveTo(previous.x * CANVAS_SIZE, previous.y * CANVAS_SIZE);
    context.lineTo(point.x * CANVAS_SIZE, point.y * CANVAS_SIZE);
    context.stroke();
  }

  function stopDrawing(): void {
    const activeStroke = activeStrokeRef.current;
    if (!activeStroke) return;
    const updated = [...strokesRef.current, { points: [...activeStroke] }];
    strokesRef.current = updated;
    activeStrokeRef.current = null;
    setStrokes(updated);
  }

  function clearDrawing(): void {
    if (!canDraw) return;
    strokesRef.current = [];
    activeStrokeRef.current = null;
    setStrokes([]);
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (context && canvas) context.clearRect(0, 0, canvas.width, canvas.height);
  }

  async function submitDrawing(): Promise<void> {
    if (!prompt || !canDraw || submissionLockRef.current) return;
    stopDrawing();
    submissionLockRef.current = true;
    setSubmitting(true);
    setError('');
    const drawing: FinalDrawing = { inputVersion: 1, strokes: strokesRef.current };
    const reply = await api<{ readonly accepted: true }>(`/rounds/${encodeURIComponent(prompt.roundId)}/submission`, 'POST', drawing);
    submissionLockRef.current = false;
    setSubmitting(false);
    if (!reply.ok) {
      if (reply.error === 'duplicate') setSubmitted(true);
      setError(reply.error);
      return;
    }
    setSubmitted(true);
  }

  async function runAction(action: () => Promise<void>): Promise<void> {
    setActionLoading(true);
    setError('');
    await action();
    setActionLoading(false);
  }

  const promptStyleInfo = prompt ? CHALLENGE_STYLE_INFO[prompt.style] : null;
  const promptProjectionLabel = prompt ? CHALLENGE_PROJECTION_LABELS[prompt.projection] : '';
  const projectionCue = prompt?.projection === 'curvilinear_fisheye'
    ? ' Straight 3D edges curve under fisheye projection.'
    : '';

  return (
    <section className="w-full rounded-xl border border-border bg-surface/90 p-5 text-foreground shadow-lg">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h2 className="m-0 font-display text-lg font-bold tracking-wider text-primary">
            CUBE CHALLENGE
          </h2>
          <p className="mt-0.5 font-mono text-xs text-muted break-all">
            Room: {room.roomId}
          </p>
        </div>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={actionLoading}
          onClick={() => void runAction(onLeave)}
        >
          Leave room
        </Button>
      </header>

      <div className="mb-5">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-foreground">
            Players ({room.members.length}/4)
          </h3>
          <Badge variant={activeRound ? 'warning' : 'success'}>
            {activeRound ? 'IN ROUND' : 'LOBBY'}
          </Badge>
        </div>

        <div className="space-y-1.5">
          {room.members.map((member) => (
            <div
              key={member.userId}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-surface-raised px-3 py-2 text-sm"
            >
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenProfile(member.userId)}
                  className="font-semibold text-foreground underline decoration-border underline-offset-4 hover:text-primary"
                >
                  {member.label}
                </button>
                {member.userId === currentUserId && (
                  <span className="text-xs text-muted">(You)</span>
                )}
                {member.userId === room.hostId && (
                  <span className="font-mono text-xs text-primary">★ Host</span>
                )}
              </div>

              <div className="flex items-center gap-3 text-xs font-mono">
                <span className={member.connected ? 'text-emerald-400' : 'text-muted'}>
                  {member.connected ? 'Connected' : 'Offline'}
                </span>
                <span className={member.ready ? 'text-emerald-400' : 'text-amber-400'}>
                  {member.ready ? 'Ready' : 'Not ready'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {!activeRound && (
        <div className="mb-5 rounded-xl border border-border bg-surface-raised p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-foreground">
              <Sliders size={14} className="text-secondary" />
              {finished ? 'Next Round Setup' : 'Challenge Setup'}
            </h3>
            {isHost && (
              <span className="text-xs text-muted">
                Changing type resets everyone&apos;s ready state
              </span>
            )}
          </div>

          {isHost ? (
            <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted">
                  Challenge Style
                </span>
                <select
                  aria-label="Challenge style"
                  disabled={actionLoading}
                  value={room.challengeStyle}
                  onChange={(event) =>
                    void runAction(() =>
                      onSettingsChange(
                        event.target.value as ChallengeStyleFilter,
                        room.challengeProjection
                      )
                    )
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                >
                  <option value="any">Any style</option>
                  {CHALLENGE_STYLES.map((style) => (
                    <option key={style} value={style}>
                      {CHALLENGE_STYLE_INFO[style].label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted">
                  Projection
                </span>
                <select
                  aria-label="Projection"
                  disabled={actionLoading}
                  value={room.challengeProjection}
                  onChange={(event) =>
                    void runAction(() =>
                      onSettingsChange(
                        room.challengeStyle,
                        event.target.value as ChallengeProjectionFilter
                      )
                    )
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                >
                  <option value="any">Any projection</option>
                  {CHALLENGE_PROJECTIONS.map((projection) => (
                    <option key={projection} value={projection}>
                      {CHALLENGE_PROJECTION_LABELS[projection]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : (
            <p className="mb-4 rounded-lg border border-border bg-background/70 px-3 py-2 text-sm text-foreground">
              Selected challenge:{' '}
              <strong className="text-secondary">{selectedStyleLabel}</strong>
              {' · '}
              <strong className="text-primary">{selectedProjectionLabel}</strong>
            </p>
          )}

          <p className="mb-3 text-sm text-muted">
            {myMember?.ready
              ? 'You are ready. Waiting for the host to start.'
              : 'Review the challenge type and mark ready when you are set.'}
          </p>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant={myMember?.ready ? 'secondary' : 'primary'}
              disabled={!myMember || actionLoading}
              onClick={() => void runAction(() => onReadyChange(!myMember?.ready))}
            >
              {myMember?.ready ? 'Cancel ready' : 'I am ready'}
            </Button>

            {isHost && (
              <Button
                type="button"
                variant="primary"
                disabled={!allReady || actionLoading}
                onClick={() => void runAction(onStart)}
              >
                {finished ? 'Start next round' : 'Start challenge'}
              </Button>
            )}
          </div>

          {isHost && !allReady && (
            <p className="mt-2 text-xs text-muted">
              All players must be ready before the host can start.
            </p>
          )}
        </div>
      )}

      {prompt && activeRound && (
        <div>
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Sparkles size={15} className="text-secondary" />
                <h3 className="m-0 font-display text-sm font-bold text-foreground">
                  {promptStyleInfo?.label} · {promptProjectionLabel}
                </h3>
              </div>
              <p className="mt-1 text-sm text-muted">
                {promptStyleInfo?.cue}{projectionCue}
              </p>
            </div>

            <div
              aria-live="polite"
              className={`font-display text-2xl font-extrabold ${timeLeft <= 5 ? 'text-red-400' : 'text-emerald-400'}`}
            >
              {roundStarted ? `${timeLeft}s` : 'Starting…'}
            </div>
          </div>

          <div className="relative mx-auto aspect-square w-full max-w-[540px] overflow-hidden rounded-xl border border-border bg-background touch-none">
            <svg
              viewBox={`0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}`}
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              {prompt.referenceEdges.map((edge, index) => (
                <polyline
                  key={index}
                  points={edge.points
                    .map((point) => `${point.x * CANVAS_SIZE},${point.y * CANVAS_SIZE}`)
                    .join(' ')}
                  fill="none"
                  stroke="var(--secondary)"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.9"
                />
              ))}
            </svg>

            <canvas
              ref={canvasRef}
              width={CANVAS_SIZE}
              height={CANVAS_SIZE}
              aria-label="Round drawing canvas"
              onPointerDown={startDrawing}
              onPointerMove={continueDrawing}
              onPointerUp={stopDrawing}
              onPointerCancel={stopDrawing}
              onLostPointerCapture={stopDrawing}
              className={`relative block h-full w-full touch-none ${canDraw ? 'cursor-crosshair' : 'cursor-not-allowed'}`}
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <Button
              type="button"
              variant="secondary"
              disabled={!canDraw}
              onClick={clearDrawing}
            >
              Clear drawing
            </Button>

            <Button
              type="button"
              variant="primary"
              disabled={!canDraw}
              isLoading={submitting}
              onClick={() => void submitDrawing()}
            >
              {submitted ? 'Submitted' : 'Judge drawing'}
            </Button>
          </div>

          {submitted && (
            <p className="mt-3 text-center text-sm text-emerald-400">
              Drawing accepted. Waiting for the round timer to finish and results to publish.
            </p>
          )}

          {roundEnded && !submitted && (
            <p className="mt-3 text-center text-sm text-amber-400">
              Time is up. Waiting for server scoring…
            </p>
          )}
        </div>
      )}

      {finished && prompt && (
        <div className="mt-4 rounded-xl border border-border bg-surface-raised p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="m-0 font-display text-base font-bold text-emerald-400">
                Round Results
              </h3>
              <p className="mt-0.5 text-xs text-muted">
                {promptStyleInfo?.label} · {promptProjectionLabel} · Dashed lines show target guides; green strokes are on target, coral strokes are off target.
              </p>
            </div>
            <Badge variant="info">OFFICIAL</Badge>
          </div>

          <div className="space-y-3">
            {finished.result.players.map((player) => {
              const participant = finished.participants.find(
                (item) => item.participantId === player.participantId
              );
              const outcomes = player.feedback.strokes.flatMap((stroke) => stroke.outcomes);
              const correctPoints = outcomes.filter((outcome) => outcome === 'on_target').length;
              const accuracy = outcomes.length > 0 ? (correctPoints / outcomes.length) * 100 : 0;
              const isWinner = player.rank === 1;

              return (
                <div
                  key={player.participantId}
                  className={`rounded-xl border p-4 ${
                    isWinner
                      ? 'border-amber-400/70 bg-surface'
                      : 'border-border bg-background/60'
                  }`}
                >
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-[200px_1fr]">
                    <svg
                      viewBox="0 0 1 1"
                      aria-label={`${participant?.label ?? 'Player'} final drawing`}
                      className="aspect-square w-full max-w-[200px] rounded-lg border border-border bg-background"
                    >
                      {finished.challenge.edges
                        .filter((edge) => edge.role === 'reference')
                        .map((edge) => (
                          <polyline
                            key={edge.id}
                            points={edge.points.map((point) => `${point.x},${point.y}`).join(' ')}
                            fill="none"
                            stroke="var(--secondary)"
                            strokeWidth="0.012"
                            strokeLinecap="round"
                          />
                        ))}
                      {finished.challenge.edges
                        .filter((edge) => edge.role === 'target')
                        .map((edge) => (
                          <polyline
                            key={edge.id}
                            points={edge.points.map((point) => `${point.x},${point.y}`).join(' ')}
                            fill="none"
                            stroke="var(--muted)"
                            strokeDasharray="0.016 0.012"
                            strokeWidth="0.006"
                            opacity="0.8"
                          />
                        ))}
                      {player.drawing.strokes.map((stroke, strokeIndex) => (
                        <g key={strokeIndex}>
                          {stroke.points.length === 1 && (
                            <circle
                              cx={stroke.points[0].x}
                              cy={stroke.points[0].y}
                              r="0.008"
                              fill={
                                player.feedback.strokes[strokeIndex]?.outcomes[0] === 'on_target'
                                  ? '#2dd4bf'
                                  : '#fb7185'
                              }
                            />
                          )}
                          {stroke.points.slice(1).map((end, pointIndex) => (
                            <line
                              key={pointIndex}
                              x1={stroke.points[pointIndex].x}
                              y1={stroke.points[pointIndex].y}
                              x2={end.x}
                              y2={end.y}
                              stroke={
                                player.feedback.strokes[strokeIndex]?.outcomes[pointIndex + 1] === 'on_target'
                                  ? '#2dd4bf'
                                  : '#fb7185'
                              }
                              strokeWidth="0.01"
                              strokeLinecap="round"
                            />
                          ))}
                        </g>
                      ))}
                    </svg>

                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-lg font-extrabold text-foreground">
                            {isWinner ? '🏆 ' : ''}#{player.rank} {participant?.label ?? 'Player'}
                          </div>
                          {participant?.timedOut && (
                            <span className="text-xs text-amber-400">Timed out</span>
                          )}
                        </div>

                        <div className="text-right">
                          <div className={`font-display text-2xl font-extrabold ${isWinner ? 'text-amber-300' : 'text-emerald-400'}`}>
                            {player.score.toFixed(1)}
                          </div>
                          <span className="text-xs text-muted">/ 100 points</span>
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                        <div className="rounded-lg bg-surface-raised p-2">
                          <div className="text-muted">Accuracy</div>
                          <div className="text-sm font-bold text-foreground">{accuracy.toFixed(1)}%</div>
                        </div>
                        <div className="rounded-lg bg-surface-raised p-2">
                          <div className="text-muted">Time</div>
                          <div className="text-sm font-bold text-foreground">{(player.elapsedMs / 1000).toFixed(1)}s</div>
                        </div>
                        <div className="rounded-lg bg-surface-raised p-2">
                          <div className="text-muted">Targets</div>
                          <div className="text-sm font-bold text-foreground">
                            {player.feedback.targets.filter((target) => target.meetsThreshold).length}/{player.feedback.targets.length}
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 grid max-h-36 grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
                        {player.feedback.targets.map((target, targetIndex) => (
                          <div key={target.edgeId} className="text-xs">
                            <div className="mb-0.5 flex justify-between text-muted">
                              <span>Edge {targetIndex + 1}</span>
                              <span>{Math.round(target.coverage * 100)}%</span>
                            </div>
                            <div className="h-1.5 overflow-hidden rounded-full bg-surface-raised">
                              <div
                                className={`h-full rounded-full ${target.meetsThreshold ? 'bg-emerald-400' : 'bg-amber-400'}`}
                                style={{ width: `${Math.max(0, Math.min(100, target.coverage * 100))}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-400">
          {error}
        </p>
      )}
    </section>
  );
}

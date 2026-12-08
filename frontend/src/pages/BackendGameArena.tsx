import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../theme/ThemeContext';
import type { PointerEvent } from 'react';
import {
  api,
  type ApiPoint,
  type ApiRoomView,
  type ApiStroke,
} from '../services/api';

interface BackendGameArenaProps {
  room: ApiRoomView;
  currentUserId: string;
  onReadyChange: (ready: boolean) => void | Promise<void>;
  onStart: () => void | Promise<void>;
  onLeave: () => void | Promise<void>;
}

const CANVAS_WIDTH = 900;
const CANVAS_HEIGHT = 500;

function getThemePrimaryColor(): string {
  return getComputedStyle(document.documentElement)
    .getPropertyValue('--primary')
    .trim() || '#ff3cac';
}

function getPoint(event: PointerEvent<HTMLCanvasElement>): ApiPoint {
  const rect = event.currentTarget.getBoundingClientRect();

  return {
    x: Math.max(
      0,
      Math.min(1, (event.clientX - rect.left) / rect.width)
    ),
    y: Math.max(
      0,
      Math.min(1, (event.clientY - rect.top) / rect.height)
    ),
  };
}

function drawStroke(
  context: CanvasRenderingContext2D,
  stroke: ApiStroke
): void {
  if (stroke.points.length === 0) return;

  context.beginPath();
  context.strokeStyle = getThemePrimaryColor();
  context.lineWidth = 5;
  context.lineCap = 'round';
  context.lineJoin = 'round';

  const first = stroke.points[0];

  context.moveTo(
    first.x * CANVAS_WIDTH,
    first.y * CANVAS_HEIGHT
  );

  if (stroke.points.length === 1) {
    context.lineTo(
      first.x * CANVAS_WIDTH + 0.1,
      first.y * CANVAS_HEIGHT + 0.1
    );
  }

  stroke.points.forEach((point) => {
    context.lineTo(
      point.x * CANVAS_WIDTH,
      point.y * CANVAS_HEIGHT
    );
  });

  context.stroke();
}

function getTimeLeft(endsAt: string, now: number): number {
  return Math.max(0, Math.ceil((Date.parse(endsAt) - now) / 1000));
}

export default function BackendGameArena({
  room,
  currentUserId,
  onReadyChange,
  onStart,
  onLeave,
}: BackendGameArenaProps) {
  const { theme } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef<ApiStroke[]>([]);
  const activeStrokeRef = useRef<ApiPoint[] | null>(null);
  const submissionLockRef = useRef(false);
  const autoSubmitAttemptedRef = useRef(false);

  const [strokes, setStrokes] = useState<ApiStroke[]>([]);
  const [now, setNow] = useState(Date.now());
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');

  const prompt = room.prompt;
  const myMember = room.members.find(
    (member) => member.userId === currentUserId
  );

  const isHost = room.hostId === currentUserId;
  const allReady = room.members.length > 0 &&
    room.members.every((member) => member.ready);

  const startsAt = prompt ? Date.parse(prompt.startsAt) : 0;
  const endsAt = prompt ? Date.parse(prompt.endsAt) : 0;
  const roundStarted = Boolean(prompt && now >= startsAt);
  const roundEnded = Boolean(prompt && now >= endsAt);
  const timeLeft = prompt ? getTimeLeft(prompt.endsAt, now) : 0;

  type RoundPublication =
    | { status: 'pending' }
    | {
        status: 'complete';
        participants: {
          participantId: string;
          userId: string;
          label: string;
          timedOut: boolean;
        }[];
        result: {
          players: {
            participantId: string;
            rank: number;
            score: number;
            elapsedMs: number;
            feedback: {
              strokes: { outcomes: ('on_target' | 'off_target')[] }[];
              targets: {
                edgeId: string;
                coverage: number;
                meetsThreshold: boolean;
              }[];
            };
          }[];
        };
      };

  const publication = room.publication as RoundPublication | null;

  const roundActive = Boolean(
    prompt && roundStarted && !roundEnded
  );

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(Date.now());
    }, 100);

    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!prompt) return;

    strokesRef.current = [];
    activeStrokeRef.current = null;
    setStrokes([]);
    setSubmitted(false);
    setSubmitting(false);
    submissionLockRef.current = false;
    autoSubmitAttemptedRef.current = false;
    setError('');

    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');

    if (context && canvas) {
      context.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, [prompt?.roundId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');

    if (!context || !canvas) return;

    context.clearRect(0, 0, canvas.width, canvas.height);
    strokes.forEach((stroke) => drawStroke(context, stroke));
  }, [strokes, theme]);

  function startDrawing(event: PointerEvent<HTMLCanvasElement>): void {
    if (!roundActive || submitted || submitting) return;

    event.currentTarget.setPointerCapture(event.pointerId);

    const point = getPoint(event);
    activeStrokeRef.current = [point];

    const context = event.currentTarget.getContext('2d');

    if (context) {
      drawStroke(context, { points: [point] });
    }
  }

  function continueDrawing(event: PointerEvent<HTMLCanvasElement>): void {
    const activeStroke = activeStrokeRef.current;

    if (!activeStroke || !roundActive) return;

    const point = getPoint(event);
    const previous = activeStroke[activeStroke.length - 1];

    activeStroke.push(point);

    const context = event.currentTarget.getContext('2d');

    if (context) {
      context.beginPath();
      context.strokeStyle = getThemePrimaryColor();
      context.lineWidth = 5;
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.moveTo(
        previous.x * CANVAS_WIDTH,
        previous.y * CANVAS_HEIGHT
      );
      context.lineTo(
        point.x * CANVAS_WIDTH,
        point.y * CANVAS_HEIGHT
      );
      context.stroke();
    }
  }

  function stopDrawing(): void {
    const activeStroke = activeStrokeRef.current;

    if (!activeStroke) return;

    const newStroke: ApiStroke = {
      points: [...activeStroke],
    };

    const updatedStrokes = [...strokesRef.current, newStroke];

    strokesRef.current = updatedStrokes;
    activeStrokeRef.current = null;
    setStrokes(updatedStrokes);
  }

  function clearDrawing(): void {
    if (!roundActive || submitted || submitting) return;

    strokesRef.current = [];
    activeStrokeRef.current = null;
    setStrokes([]);

    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');

    if (context && canvas) {
      context.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  async function submitDrawing(automatic = false): Promise<void> {
    if (
      !prompt ||
      (!automatic && !roundActive) ||
      submitted ||
      submissionLockRef.current
    ) return;

    submissionLockRef.current = true;
    setSubmitting(true);
    setError('');

    try {
      await api.submitDrawing(prompt.roundId, {
        inputVersion: 1,
        strokes: strokesRef.current,
      });

      setSubmitted(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Drawing submission failed'
      );
    } finally {
      submissionLockRef.current = false;
      setSubmitting(false);
    }
  }

  useEffect(() => {
    if (
      !roundEnded ||
      submitted ||
      autoSubmitAttemptedRef.current
    ) return;

    autoSubmitAttemptedRef.current = true;
    void submitDrawing(true);
  }, [roundEnded, submitted, prompt?.roundId]);

  async function runAction(
    action: () => void | Promise<void>
  ): Promise<void> {
    setActionLoading(true);
    setError('');

    try {
      await action();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Something went wrong'
      );
    } finally {
      setActionLoading(false);
    }
  }

  const buttonStyle = {
    padding: '10px 18px',
    borderRadius: '8px',
    border: '1px solid var(--primary)',
    background: 'var(--primary)',
    color: 'var(--primary-foreground)',
    fontWeight: 700,
    cursor: 'pointer',
  } as const;

  const secondaryButtonStyle = {
    ...buttonStyle,
    background: 'transparent',
    borderColor: 'var(--border)',
    color: 'var(--foreground)',
  } as const;

  return (
    <section
      style={{
        width: '100%',
        padding: '20px',
        borderRadius: '14px',
        background: 'var(--surface)',
        color: 'var(--foreground)',
        border: '1px solid var(--border)',
      }}
    >
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '20px',
        }}
      >
        <div>
          <h2 style={{ margin: 0, color: 'var(--primary)' }}>
            CUBE CHALLENGE
          </h2>
          <small style={{ color: 'var(--muted)' }}>
            Room: {room.roomId}
          </small>
        </div>

        <button
          style={secondaryButtonStyle}
          disabled={actionLoading}
          onClick={() => void runAction(onLeave)}
        >
          Leave room
        </button>
      </header>

      <div style={{ marginBottom: '20px' }}>
        <h3>Players ({room.members.length}/4)</h3>

        {room.members.map((member) => (
          <div
            key={member.userId}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              padding: '10px',
              marginBottom: '6px',
              borderRadius: '7px',
              background: 'var(--surface-raised)',
            }}
          >
            <span>
              {member.label}
              {member.userId === currentUserId ? ' (You)' : ''}
              {member.userId === room.hostId ? ' ★ Host' : ''}
            </span>

            <span style={{ display: 'flex', gap: '12px' }}>
              <span style={{ color: member.connected ? '#5ee6c1' : 'var(--muted)' }}>
                {member.connected ? 'Connected' : 'Offline'}
              </span>
              <span style={{ color: member.ready ? '#5ee6c1' : '#ffb86c' }}>
                {member.ready ? 'Ready' : 'Not ready'}
              </span>
            </span>
          </div>
        ))}
      </div>

      {!prompt && (
        <div style={{ padding: '20px', background: 'var(--surface-raised)', borderRadius: '10px' }}>
          <h3>Waiting for the next round</h3>
          <p style={{ color: 'var(--muted)' }}>
            {myMember?.ready
              ? 'You are ready. Waiting for the host to start.'
              : 'Get ready when you are ready to play.'}
          </p>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button
              style={buttonStyle}
              disabled={!myMember || actionLoading}
              onClick={() =>
                void runAction(() =>
                  onReadyChange(!myMember?.ready)
                )
              }
            >
              {myMember?.ready ? 'Cancel ready' : 'I am ready'}
            </button>

            {isHost && (
              <button
                style={secondaryButtonStyle}
                disabled={!allReady || actionLoading}
                onClick={() => void runAction(onStart)}
              >
                Start challenge
              </button>
            )}
          </div>

          {isHost && !allReady && (
            <p style={{ color: 'var(--muted)', fontSize: '13px' }}>
              All players must be ready before the host can start.
            </p>
          )}
        </div>
      )}

      {prompt && (
        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
              marginBottom: '14px',
            }}
          >
            <div>
              <h3 style={{ margin: 0 }}>Draw the reference</h3>
              <small style={{ color: 'var(--muted)' }}>
                Use your mouse or touchscreen
              </small>
            </div>

            <div
              style={{
                fontSize: '28px',
                fontWeight: 800,
                color: timeLeft <= 5 ? '#ff6b6b' : '#5ee6c1',
              }}
            >
              {roundStarted ? `${timeLeft}s` : 'Starting...'}
            </div>
          </div>

          <div
            style={{
              position: 'relative',
              width: '100%',
              overflow: 'hidden',
              borderRadius: '10px',
              background: 'var(--background)',
              border: '1px solid var(--border)',
              touchAction: 'none',
            }}
          >
            <svg
              viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
              preserveAspectRatio="none"
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                pointerEvents: 'none',
              }}
            >
              {prompt.referenceEdges.map((edge, index) => (
                <polyline
                  key={index}
                  points={edge.points
                    .map((point) =>
                      `${point.x * CANVAS_WIDTH},${point.y * CANVAS_HEIGHT}`
                    )
                    .join(' ')}
                  fill="none"
                  stroke="var(--secondary)"
                  strokeWidth="3"
                  opacity="0.8"
                />
              ))}
            </svg>

            <canvas
              ref={canvasRef}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              onPointerDown={startDrawing}
              onPointerMove={continueDrawing}
              onPointerUp={stopDrawing}
              onPointerCancel={stopDrawing}
              style={{
                display: 'block',
                position: 'relative',
                width: '100%',
                height: 'auto',
                aspectRatio: `${CANVAS_WIDTH} / ${CANVAS_HEIGHT}`,
                cursor: roundActive ? 'crosshair' : 'not-allowed',
                touchAction: 'none',
              }}
            />
          </div>

          <div
            style={{
              display: 'flex',
              gap: '10px',
              flexWrap: 'wrap',
              marginTop: '14px',
            }}
          >
            <button
              style={secondaryButtonStyle}
              disabled={!roundActive || submitted || submitting}
              onClick={clearDrawing}
            >
              Clear drawing
            </button>

            <button
              style={buttonStyle}
              disabled={!roundActive || submitted || submitting}
              onClick={() => void submitDrawing()}
            >
              {submitting ? 'Submitting...' : submitted ? 'Submitted' : 'Judge drawing'}
            </button>

            {room.members.length === 1 && publication?.status === 'complete' && (
              <button
                style={{ ...buttonStyle, marginLeft: 'auto' }}
                disabled={actionLoading}
                onClick={() =>
                  void runAction(async () => {
                    await onReadyChange(true);
                    await onStart();
                  })
                }
              >
                {actionLoading ? 'Retrying...' : 'Retry'}
              </button>
            )}
          </div>

          {submitted && (
            <p style={{ color: '#5ee6c1' }}>
              Drawing submitted. Waiting for the round to finish and results to be published.
            </p>
          )}

          {roundEnded && !submitted && (
            <p style={{ color: '#ffb86c' }}>
              Time is up. The backend will close the round.
            </p>
          )}
        </div>
      )}

      {publication?.status === 'complete' && (
        <div
          style={{
            marginTop: '24px',
            padding: '20px',
            borderRadius: '12px',
            background: 'var(--surface-raised)',
            border: '1px solid var(--border)',
          }}
        >
          <h3 style={{ color: '#5ee6c1', marginTop: 0 }}>
            Round Results
          </h3>

          <p style={{ color: 'var(--muted)', marginTop: 0 }}>
            The round has finished. Here are the final scores.
          </p>

          {publication.result.players.map((player) => {
            const participant = publication.participants.find(
              (item) => item.participantId === player.participantId
            );

            const outcomes = player.feedback.strokes.flatMap(
              (stroke) => stroke.outcomes
            );

            const correctPoints = outcomes.filter(
              (outcome) => outcome === 'on_target'
            ).length;

            const totalPoints = outcomes.length;

            const accuracy = totalPoints > 0
              ? (correctPoints / totalPoints) * 100
              : 0;

            const isWinner = player.rank === 1;

            return (
              <div
                key={player.participantId}
                style={{
                  padding: '18px',
                  marginBottom: '12px',
                  borderRadius: '10px',
                  background: isWinner ? 'var(--surface-raised)' : 'var(--surface)',
                  border: isWinner
                    ? '1px solid #ffca70'
                    : '1px solid var(--border)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '12px',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '18px', fontWeight: 800 }}>
                      {isWinner ? '🏆 ' : ''}
                      {participant?.label ?? 'Player'}
                    </div>

                    <small style={{ color: 'var(--muted)' }}>
                      {player.rank === 1
                        ? '1st place'
                        : player.rank === 2
                          ? '2nd place'
                          : `${player.rank}th place`}
                    </small>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div
                      style={{
                        fontSize: '28px',
                        fontWeight: 800,
                        color: isWinner ? '#ffca70' : '#5ee6c1',
                      }}
                    >
                      {player.score.toFixed(1)}
                    </div>
                    <small style={{ color: 'var(--muted)' }}>/ 100 points</small>
                  </div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                    gap: '12px',
                    marginTop: '18px',
                  }}
                >
                  <div>
                    <small style={{ color: 'var(--muted)' }}>Drawing accuracy</small>
                    <div style={{ fontSize: '18px', fontWeight: 700 }}>
                      {accuracy.toFixed(1)}%
                    </div>
                    <small style={{ color: 'var(--muted)' }}>
                      {correctPoints}/{totalPoints} correct points
                    </small>
                  </div>

                  <div>
                    <small style={{ color: 'var(--muted)' }}>Time taken</small>
                    <div style={{ fontSize: '18px', fontWeight: 700 }}>
                      {(player.elapsedMs / 1000).toFixed(1)}s
                    </div>
                  </div>

                  <div>
                    <small style={{ color: 'var(--muted)' }}>Targets completed</small>
                    <div style={{ fontSize: '18px', fontWeight: 700 }}>
                      {player.feedback.targets.filter(
                        (target) => target.meetsThreshold
                      ).length}/{player.feedback.targets.length}
                    </div>
                  </div>
                </div>

                <div style={{ marginTop: '18px' }}>
                  <strong style={{ fontSize: '13px' }}>
                    Target completion
                  </strong>

                  {player.feedback.targets.map((target) => (
                    <div
                      key={target.edgeId}
                      style={{ marginTop: '12px' }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '12px',
                          color: 'var(--foreground)',
                          marginBottom: '5px',
                        }}
                      >
                        <span>Target {target.edgeId}</span>
                        <span>
                          {(target.coverage * 100).toFixed(1)}%
                        </span>
                      </div>

                      <div
                        style={{
                          height: '7px',
                          background: 'var(--background)',
                          borderRadius: '10px',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${Math.max(0, Math.min(100, target.coverage * 100))}%`,
                            height: '100%',
                            background: target.meetsThreshold
                              ? '#5ee6c1'
                              : '#ffb86c',
                            borderRadius: '10px',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {participant?.timedOut && (
                  <p style={{ color: '#ffb86c', fontSize: '13px' }}>
                    This player timed out.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {error && (
        <p style={{ color: '#ff7777', marginTop: '14px' }}>
          {error}
        </p>
      )}
    </section>
  );
}

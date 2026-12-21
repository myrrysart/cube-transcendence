import { useEffect, useRef, useState } from 'react'
import type { FinalDrawing, Point, Stroke } from '../../core/game-engine'
import type { Publication, RoundPrompt } from '../../core/protocol'
import { api } from './api'
import { useLanguage } from './language/LanguageContext'
import { edgeLabelKey, screenEdgeLabels } from './edgeLabel'

export function RoundBoard({ prompt, publication, userId }: { prompt: RoundPrompt; publication: Publication | null; userId?: string }) {
  const { t } = useLanguage()
  const [strokes, setStrokes] = useState<readonly Stroke[]>([])
  const [accepted, setAccepted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [hoveredResultId, setHoveredResultId] = useState<string | null>(null)
  const [selectedResultId, setSelectedResultId] = useState<string | null>(null)
  const activeResultId = selectedResultId ?? hoveredResultId
  const [now, setNow] = useState(Date.now())
  const [submittedAt, setSubmittedAt] = useState<number>()
  const active = useRef(false)
  const submissionStarted = useRef(false)
  const autoSubmissionAttempted = useRef(false)
  const finished = publication?.status === 'complete' ? publication : undefined
  const ownId = finished?.participants.find(p => p.userId === userId)?.participantId
  const player = finished?.result.players.find(p => p.participantId === ownId) ?? (!userId ? finished?.result.players[0] : undefined)
  const edgeNames = finished ? screenEdgeLabels(finished.challenge) : {}
  const displayed = player?.drawing.strokes ?? strokes
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(timer)
  }, [])
  const isInfinite = prompt.endsAt === null
  const endMs = prompt.endsAt === null ? null : Date.parse(prompt.endsAt)
  const totalSeconds = endMs === null ? 0 : Math.max(1, Math.ceil((endMs - Date.parse(prompt.startsAt)) / 1000))
  const seconds = endMs === null ? Number.POSITIVE_INFINITY : Math.max(0, Math.ceil((endMs - (submittedAt ?? now)) / 1000))
  const started = now >= Date.parse(prompt.startsAt)
  const displaySeconds = started ? seconds : totalSeconds
  const canDraw = started && (isInfinite || seconds > 0) && !accepted && !busy && !finished
  const point = (event: React.PointerEvent<SVGSVGElement>): Point => {
    const bounds = event.currentTarget.getBoundingClientRect()
    return { x: Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width)), y: Math.min(1, Math.max(0, (event.clientY - bounds.top) / bounds.height)) }
  }
  const pointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!canDraw || strokes.length >= 256) return
    event.currentTarget.setPointerCapture(event.pointerId); active.current = true
    const first = point(event)
    setStrokes(current => [...current, { points: [first] }])
  }
  const pointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!active.current || !canDraw) return
    const next = point(event)
    setStrokes(current => {
      if ((current[current.length - 1]?.points.length ?? 0) >= 4096 || current.reduce((sum, stroke) => sum + stroke.points.length, 0) >= 16384) return current
      return current.map((stroke, index) => index === current.length - 1 ? { points: [...stroke.points, next] } : stroke)
    })
  }
  const submit = async () => {
    if (submissionStarted.current || accepted || finished) return
    submissionStarted.current = true
    autoSubmissionAttempted.current = true
    setSubmittedAt(Date.now())
    active.current = false
    setBusy(true)
    setError('')
    const drawing: FinalDrawing = { inputVersion: 1, strokes }
    const reply = await api<{ accepted: true }>(`/rounds/${prompt.roundId}/submission`, 'POST', drawing)
    setBusy(false)
    if (!reply.ok) {
      if (reply.error === 'duplicate') {
        setAccepted(true)
        return
      }
      submissionStarted.current = false
      setSubmittedAt(undefined)
      setError(reply.error)
      return
    }
    setAccepted(true)
  }

  useEffect(() => {
    if (!isInfinite && started && seconds <= 2 && !autoSubmissionAttempted.current && !accepted && !busy && !finished) {
      void submit()
    }
  }, [isInfinite, started, seconds, accepted, busy, finished, strokes])
  return <div className={`practice-layout${finished ? " has-final-results" : " round-in-progress"}`}>{!finished && <section className="card">
    <div className={`round-timer${!isInfinite && seconds <= 10 ? ' is-critical' : !isInfinite && seconds <= 30 ? ' is-warning' : ''}`} role="timer" aria-label={isInfinite ? t('noTimeLimit') : `${displaySeconds} seconds remaining`}>
      <svg className="round-timer-ring" viewBox="0 0 100 100" aria-hidden="true">
        <circle className="round-timer-track" cx="50" cy="50" r="44" />
        <circle className="round-timer-progress" cx="50" cy="50" r="44" strokeDasharray="276.46" strokeDashoffset={isInfinite ? 0 : 276.46 * (1 - Math.max(0, Math.min(1, (started ? seconds : totalSeconds) / totalSeconds)))} />
      </svg>
      <div className="round-timer-content">
        <span className="round-timer-label">{!started ? t('getReady') : isInfinite ? t('noLimit') : seconds <= 10 ? t('hurryUp') : t('timeLeft')}</span>
        <strong>{isInfinite ? '∞' : `${String(Math.floor(displaySeconds / 60)).padStart(2, '0')}:${String(displaySeconds % 60).padStart(2, '0')}`}</strong>
        <span className="round-timer-unit">{accepted ? t('drawingSaved') : isInfinite ? (prompt.closeRule === 'first_submission' ? t('firstSubmit') : t('untimed')) : t('remaining')}</span>
        {submittedAt !== undefined && (
          <span className="round-timer-unit">
            {t('submittedIn')}: {String(Math.floor(Math.max(0, submittedAt - Date.parse(prompt.startsAt)) / 60000)).padStart(2, '0')}:{String(Math.floor(Math.max(0, submittedAt - Date.parse(prompt.startsAt)) / 1000) % 60).padStart(2, '0')}
          </span>
        )}
      </div>
    </div>
    <svg viewBox="0 0 1 1" aria-label={t("roundDrawingCanvas")} role="img" style={{ width: '100%', aspectRatio: '1', background: '#f7faf8', touchAction: 'none', cursor: canDraw ? 'crosshair' : 'default' }} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={() => { active.current = false }} onPointerCancel={() => { active.current = false }} onLostPointerCapture={() => { active.current = false }}>
      {prompt.referenceEdges.map((edge, index) => <polyline key={index} points={edge.points.map(p => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#17775c" strokeWidth=".008" />)}
      {displayed.map((stroke, i) => <g key={i}>{stroke.points.length === 1 && <circle cx={stroke.points[0].x} cy={stroke.points[0].y} r=".004" fill={player ? player.feedback.strokes[i].outcomes[0] === 'on_target' ? '#17775c' : '#d95d47' : '#253b45'} />}{stroke.points.slice(1).map((end, j) => <line key={j} x1={stroke.points[j].x} y1={stroke.points[j].y} x2={end.x} y2={end.y} stroke={player ? player.feedback.strokes[i].outcomes[j + 1] === 'on_target' ? '#17775c' : '#d95d47' : '#253b45'} strokeWidth=".005" strokeLinecap="round" />)}</g>)}
    </svg><div className="action-row"><button className="secondary" disabled={!canDraw} onClick={() => setStrokes([])}>{t("clearDrawing")}</button><button className="primary" disabled={!canDraw} onClick={() => { void submit() }}>{t("submitFinalDrawing")}</button></div>{error && <p role="alert" className="import-error">{error}</p>}<p className="keyboard-note">{t("round")}: {prompt.roundId} · {t("closeRoundOn")}: {prompt.closeRule === 'first_submission' ? t("closeRuleFirstSubmission") : t("closeRuleAllSubmitted")}</p>
  </section>}<aside className="card result-card" aria-live="polite">{(player || accepted || (!isInfinite && seconds === 0)) && <h2>{player ? `${t("yourScore")}: ${Math.round(player.score)}% · ${t("rank")} ${player.rank}` : t('waitingForScoring')}</h2>}
    {finished && <>
      <section className="results-showcase">
        <div className="results-heading">
          <span className="results-kicker">{t("finalStandings")}</span>
          <h3>{t("playerResults")}</h3>
          <p>{t("compareScores")}</p>
        </div>

        <div className="result-player-cards">
          {finished.result.players.map((result, index) => {
            const participant = finished.participants.find(p => p.participantId === result.participantId)
            const color = ['#e879f9', '#38bdf8', '#fbbf24', '#4ade80'][index % 4]
            const isHighlighted = activeResultId === result.participantId
            return (
              <article
                className={`result-player-card${isHighlighted ? ' is-highlighted' : ''}`}
                key={result.participantId}
                style={{ '--player-color': color } as React.CSSProperties}
                onMouseEnter={() => setHoveredResultId(result.participantId)}
                onMouseLeave={() => setHoveredResultId(null)}
              >
                <div className="result-player-top">
                  <span className="result-player-rank">#{result.rank}</span>
                  <span className="result-player-name">{participant?.label ?? t('playerFallback')}</span>
                  <strong className="result-player-score">{Math.round(result.score)}%</strong>
                </div>
                {participant?.timedOut && <span className="result-timeout">{t("timedOut")}</span>}
                <div className="result-coverage-list">
                  {result.feedback.targets.map(target => (
                    <div className="result-coverage-row" key={target.edgeId}>
                      <span className="result-edge-name">{edgeNames[target.edgeId] ?? t(edgeLabelKey(target.edgeId))}</span>
                      <div className="result-coverage-track">
                        <span style={{ width: `${Math.round(target.coverage * 100)}%` }} />
                      </div>
                      <strong>{Math.round(target.coverage * 100)}%</strong>
                    </div>
                  ))}
                </div>
              </article>
            )
          })}
        </div>

        <div className="results-comparison-heading">
          <div>
            <span className="results-kicker">{t("drawingAnalysis")}</span>
            <h3>{t("combinedComparison")}</h3>
          </div>
        </div>
        <p className="keyboard-note">{t("correctTargetLegend")}</p>

        <svg viewBox="0 0 1 1" role="img" aria-label={t("combinedComparisonLabel")} className="results-comparison-canvas">
          {finished.challenge.edges.map(edge => <polyline key={edge.id} points={edge.points.map(p => `${p.x},${p.y}`).join(' ')} fill="none" stroke={edge.role === 'reference' ? '#17775c' : edge.role === 'target' ? '#38bdf8' : '#94a3b8'} strokeDasharray={edge.role === 'hidden' ? '.012 .008' : undefined} opacity={edge.role === 'hidden' ? 0.65 : 1} strokeWidth=".008" />)}
          {finished.result.players.map((result, index) => {
            const color = ['#e879f9', '#38bdf8', '#fbbf24', '#4ade80'][index % 4]
            const highlighted = activeResultId === result.participantId
            const faded = activeResultId !== null && !highlighted
            return (
              <g
                key={result.participantId}
                opacity={faded ? 0.12 : highlighted ? 1 : 0.8}
                role="button"
                tabIndex={0}
                aria-label={t("highlightPlayer").replace("{player}", finished.participants.find(p => p.participantId === result.participantId)?.label ?? t("playerFallback"))}
                style={{ cursor: 'pointer' }}
                onClick={() => setSelectedResultId(current => current === result.participantId ? null : result.participantId)}
                onMouseEnter={() => setHoveredResultId(result.participantId)}
                onMouseLeave={() => setHoveredResultId(null)}
                onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelectedResultId(current => current === result.participantId ? null : result.participantId) } }}
              >
                {result.drawing.strokes.map((stroke, i) => <g key={`player-${result.participantId}-stroke-${i}`}>
                  {stroke.points.length === 1 && <circle cx={stroke.points[0].x} cy={stroke.points[0].y} r={highlighted ? '.009' : '.006'} fill={color} />}
                  {stroke.points.slice(1).map((point, j) => <line key={j} x1={stroke.points[j].x} y1={stroke.points[j].y} x2={point.x} y2={point.y} stroke={color} strokeWidth={highlighted ? '.009' : '.006'} strokeLinecap="round" strokeLinejoin="round" />)}
                </g>)}
              </g>
            )
          })}
        </svg>

        <div className="results-legend">
          {finished.result.players.map((result, index) => {
            const participant = finished.participants.find(p => p.participantId === result.participantId)
            const color = ['#e879f9', '#38bdf8', '#fbbf24', '#4ade80'][index % 4]
            return <span key={result.participantId}><i style={{ background: color }} /> {participant?.label ?? t('playerFallback')}</span>
          })}
        </div>
      </section>
      <p>{t("refreshOfficialResult")}</p>
    </>}

  </aside></div>
}

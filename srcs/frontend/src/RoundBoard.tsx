import { useEffect, useRef, useState } from 'react'
import type { FinalDrawing, Point, Stroke } from '../../core/game-engine'
import type { Publication, RoundPrompt } from '../../core/protocol'
import { api, localizeApiError } from './api'
import { useLanguage } from './language/LanguageContext'
import { edgeLabelKey, screenEdgeLabels } from './edgeLabel'

const PLAYER_COLORS = ['#1e1b4b', '#b91c1c', '#d97706', '#38bdf8'] as const

function isStoredStrokes(value: unknown): value is readonly Stroke[] {
  return Array.isArray(value) && value.every(stroke =>
    typeof stroke === 'object' && stroke !== null && Array.isArray((stroke as { points?: unknown }).points) &&
    (stroke as { points: unknown[] }).points.every(point =>
      typeof point === 'object' && point !== null &&
      typeof (point as { x?: unknown }).x === 'number' && typeof (point as { y?: unknown }).y === 'number'))
}

function loadStoredStrokes(key: string): readonly Stroke[] {
  const raw = sessionStorage.getItem(key)
  if (!raw) return []
  const parsed: unknown = JSON.parse(raw)
  return isStoredStrokes(parsed) ? parsed : []
}

export function RoundBoard({ prompt, publication, userId, onBackToLobby }: { prompt: RoundPrompt; publication: Publication | null; userId?: string; onBackToLobby?: () => void }) {
  const { t } = useLanguage()
  const storageKey = `cube-round-strokes:${prompt.roundId}`
  const [strokes, setStrokes] = useState<readonly Stroke[]>(() => loadStoredStrokes(storageKey))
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
  const edgeNames = finished ? screenEdgeLabels(finished.challenge, t) : {}
  const displayed = player?.drawing.strokes ?? strokes
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(timer)
  }, [])
  useEffect(() => {
    if (accepted || finished) {
      sessionStorage.removeItem(storageKey)
      return
    }
    sessionStorage.setItem(storageKey, JSON.stringify(strokes))
  }, [strokes, accepted, finished, storageKey])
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
      setError(localizeApiError(reply.error, t))
      return
    }
    setAccepted(true)
  }

  useEffect(() => {
    if (!isInfinite && started && seconds <= 2 && !autoSubmissionAttempted.current && !accepted && !busy && !finished) {
      void submit()
    }
  }, [isInfinite, started, seconds, accepted, busy, finished, strokes])

  const toggleSelected = (id: string) => setSelectedResultId(current => current === id ? null : id)
  const labelFor = (participantId: string) => finished?.participants.find(p => p.participantId === participantId)?.label ?? t('playerFallback')
  const displayRanks = finished
    ? finished.result.players.reduce<readonly number[]>((ranks, result, index, all) =>
        [...ranks, index > 0 && Math.round(result.score) === Math.round(all[index - 1].score) ? ranks[index - 1] : index + 1], [])
    : []

  return <div className={`practice-layout${finished ? " has-final-results" : " round-in-progress"}`}>{!finished && <section className="card">
    <div className={`round-timer${!isInfinite && seconds <= 10 ? ' is-critical' : !isInfinite && seconds <= 30 ? ' is-warning' : ''}`} role={isInfinite ? undefined : 'timer'} aria-label={isInfinite ? t('noTimeLimit') : t('secondsRemaining').replace('{seconds}', String(displaySeconds))}>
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
    <p className="keyboard-note">{t('canvasGuideHint')}</p>
    <svg viewBox="0 0 1 1" aria-label={t("roundDrawingCanvas")} role="img" style={{ width: '100%', aspectRatio: '1', background: '#f7faf8', touchAction: 'none', cursor: canDraw ? 'crosshair' : 'default' }} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={() => { active.current = false }} onPointerCancel={() => { active.current = false }} onLostPointerCapture={() => { active.current = false }}>
      {prompt.referenceEdges.map((edge, index) => <polyline key={index} points={edge.points.map(p => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#17775c" strokeWidth=".008" />)}
      {displayed.map((stroke, i) => <g key={i}>{stroke.points.length === 1 && <circle cx={stroke.points[0].x} cy={stroke.points[0].y} r=".004" fill={player ? player.feedback.strokes[i].outcomes[0] === 'on_target' ? '#17775c' : '#d95d47' : '#253b45'} />}{stroke.points.slice(1).map((end, j) => <line key={j} x1={stroke.points[j].x} y1={stroke.points[j].y} x2={end.x} y2={end.y} stroke={player ? player.feedback.strokes[i].outcomes[j + 1] === 'on_target' ? '#17775c' : '#d95d47' : '#253b45'} strokeWidth=".005" strokeLinecap="round" />)}</g>)}
    </svg><div className="action-row">
      <button type="button" className="secondary" disabled={!canDraw || strokes.length === 0} onClick={() => setStrokes(current => current.slice(0, -1))}>{t('undoStroke')}</button>
      <button type="button" className="secondary" disabled={!canDraw || strokes.length === 0} onClick={() => setStrokes([])}>{t("clearDrawing")}</button>
      <button type="button" className="primary" disabled={!canDraw || strokes.length === 0} onClick={() => { void submit() }}>{t("submitFinalDrawing")}</button>
    </div>{error && <p role="alert" className="import-error">{error}</p>}<p className="keyboard-note">{t("round")}: {prompt.roundId} · {t("closeRoundOn")}: {prompt.closeRule === 'first_submission' ? t("closeRuleFirstSubmission") : t("closeRuleAllSubmitted")}</p>
  </section>}<section className={`card result-card${accepted && !finished ? ' is-waiting' : ''}`}>{(player || accepted || (!isInfinite && seconds === 0)) && <h2 aria-live="polite">{player ? `${t("yourScore")}: ${Math.round(player.score)}% · ${t("rank")} ${displayRanks[finished?.result.players.indexOf(player) ?? 0] ?? player.rank}` : t('waitingForScoring')}</h2>}
    {finished && <>
      <section className="results-showcase">
        <div className="results-heading">
          <span className="results-kicker">{t("finalStandings")}</span>
          <h3>{t("playerResults")}</h3>
          <p>{t("compareScores")}</p>
          <p className="keyboard-note results-scoring-note">{t('scoringExplanation')}</p>
        </div>

        <div className="result-player-cards">
          {finished.result.players.map((result, index) => {
            const participant = finished.participants.find(p => p.participantId === result.participantId)
            const color = PLAYER_COLORS[index % 4]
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
                  <span className="result-player-rank">#{displayRanks[index]}</span>
                  <span className="result-player-name">{participant?.label ?? t('playerFallback')}</span>
                  <strong className="result-player-score">{Math.round(result.score)}%</strong>
                </div>
                {participant?.timedOut && <span className="result-timeout">{isInfinite ? t('didNotSubmit') : t("timedOut")}</span>}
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
          {finished.challenge.edges.filter(edge => edge.role === 'hidden').map(edge => <polyline key={edge.id} points={edge.points.map(p => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#94a3b8" strokeDasharray=".008 .010" opacity={0.45} strokeWidth=".006" />)}
          {finished.challenge.edges.filter(edge => edge.role === 'target').map(edge => <polyline key={edge.id} points={edge.points.map(p => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#475569" strokeDasharray=".018 .010" opacity={0.9} strokeWidth=".008" />)}
          {finished.challenge.edges.filter(edge => edge.role === 'reference').map(edge => <polyline key={edge.id} points={edge.points.map(p => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#17775c" strokeWidth=".009" />)}
          {finished.result.players.map((result, index) => {
            const color = PLAYER_COLORS[index % 4]
            const highlighted = activeResultId === result.participantId
            const faded = activeResultId !== null && !highlighted
            return (
              <g
                key={result.participantId}
                opacity={faded ? 0.12 : highlighted ? 1 : 0.8}
                style={{ cursor: 'pointer' }}
                onClick={() => toggleSelected(result.participantId)}
                onMouseEnter={() => setHoveredResultId(result.participantId)}
                onMouseLeave={() => setHoveredResultId(null)}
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
          <span className="legend-static"><i style={{ background: '#17775c' }} /> {t('referenceFace')}</span>
          <span className="legend-static"><i className="reference-legend" /> {t('targetLegendLabel')}</span>
          {finished.result.players.map((result, index) => {
            const isSelected = selectedResultId === result.participantId
            return <button
              type="button"
              key={result.participantId}
              className={`results-legend-btn${isSelected ? ' is-selected' : ''}`}
              aria-pressed={isSelected}
              aria-label={t("highlightPlayer").replace("{player}", labelFor(result.participantId))}
              onClick={() => toggleSelected(result.participantId)}
              onMouseEnter={() => setHoveredResultId(result.participantId)}
              onMouseLeave={() => setHoveredResultId(null)}
            ><i style={{ background: PLAYER_COLORS[index % 4] }} /> {labelFor(result.participantId)}</button>
          })}
        </div>
      </section>
      <p className="keyboard-note">{t('resultsVerifiedNote')}</p>
      {onBackToLobby && <div className="action-row"><button type="button" className="primary" onClick={onBackToLobby}>{t('returnToLobbyRematch')}</button></div>}
    </>}

  </section></div>
}

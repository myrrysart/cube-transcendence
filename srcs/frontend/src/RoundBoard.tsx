import { useEffect, useRef, useState } from 'react'
import type { FinalDrawing, Point, Stroke } from '../../core/game-engine'
import type { Publication, RoundPrompt } from '../../core/protocol'
import { api } from './api'

export function RoundBoard({ prompt, publication, userId }: { prompt: RoundPrompt; publication: Publication | null; userId?: string }) {
  const [strokes, setStrokes] = useState<readonly Stroke[]>([])
  const [accepted, setAccepted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [hoveredResultId, setHoveredResultId] = useState<string | null>(null)
  const [now, setNow] = useState(Date.now())
  const [timerStoppedAt, setTimerStoppedAt] = useState<number>()
  const active = useRef(false)
  const submissionStarted = useRef(false)
  const autoSubmissionAttempted = useRef(false)
  const finished = publication?.status === 'complete' ? publication : undefined
  const ownId = finished?.participants.find(p => p.userId === userId)?.participantId
  const player = finished?.result.players.find(p => p.participantId === ownId) ?? (!userId ? finished?.result.players[0] : undefined)
  const displayed = player?.drawing.strokes ?? strokes
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(timer)
  }, [])
  const seconds = Math.max(0, Math.ceil((Date.parse(prompt.endsAt) - (timerStoppedAt ?? now)) / 1000))
  const started = now >= Date.parse(prompt.startsAt)
  const canDraw = started && seconds > 0 && !accepted && !busy && !finished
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
    setTimerStoppedAt(Date.now())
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
      setTimerStoppedAt(undefined)
      setError(reply.error)
      return
    }
    setAccepted(true)
  }

  useEffect(() => {
    if (started && seconds <= 2 && !autoSubmissionAttempted.current && !accepted && !busy && !finished) {
      void submit()
    }
  }, [started, seconds, accepted, busy, finished, strokes])
  return <div className="practice-layout"><section className="card">
    <p aria-live="polite">{finished ? 'Result saved' : !started ? 'Round starting…' : accepted ? `Drawing accepted · ${seconds}s remaining` : `${seconds}s remaining`}</p>
    <svg viewBox="0 0 1 1" aria-label="Round drawing canvas" role="img" style={{ width: '100%', aspectRatio: '1', background: '#f7faf8', touchAction: 'none', cursor: canDraw ? 'crosshair' : 'default' }} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={() => { active.current = false }} onPointerCancel={() => { active.current = false }} onLostPointerCapture={() => { active.current = false }}>
      {prompt.referenceEdges.map((edge, index) => <polyline key={index} points={edge.points.map(p => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#17775c" strokeWidth=".008" />)}
      {displayed.map((stroke, i) => <g key={i}>{stroke.points.length === 1 && <circle cx={stroke.points[0].x} cy={stroke.points[0].y} r=".004" fill={player ? player.feedback.strokes[i].outcomes[0] === 'on_target' ? '#17775c' : '#d95d47' : '#253b45'} />}{stroke.points.slice(1).map((end, j) => <line key={j} x1={stroke.points[j].x} y1={stroke.points[j].y} x2={end.x} y2={end.y} stroke={player ? player.feedback.strokes[i].outcomes[j + 1] === 'on_target' ? '#17775c' : '#d95d47' : '#253b45'} strokeWidth=".005" strokeLinecap="round" />)}</g>)}
    </svg><div className="action-row"><button className="secondary" disabled={!canDraw} onClick={() => setStrokes([])}>Clear drawing</button><button className="primary" disabled={!canDraw} onClick={() => { void submit() }}>Submit final drawing</button></div>{error && <p role="alert" className="import-error">{error}</p>}
  </section><aside className="card result-card" aria-live="polite"><h2>{player ? `Your score: ${Math.round(player.score)}% · rank ${player.rank}` : seconds === 0 ? 'Waiting for scoring…' : 'Drawings stay private until results.'}</h2>
    {finished && <>
      <section className="results-showcase">
        <div className="results-heading">
          <span className="results-kicker">FINAL STANDINGS</span>
          <h3>Player results</h3>
          <p>Compare every player's score and target coverage.</p>
        </div>

        <div className="result-player-cards">
          {finished.result.players.map((result, index) => {
            const participant = finished.participants.find(p => p.participantId === result.participantId)
            const color = ['#e879f9', '#38bdf8', '#fbbf24', '#4ade80'][index % 4]
            const isHighlighted = hoveredResultId === result.participantId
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
                  <span className="result-player-name">{participant?.label ?? 'Player'}</span>
                  <strong className="result-player-score">{Math.round(result.score)}%</strong>
                </div>
                {participant?.timedOut && <span className="result-timeout">Timed out</span>}
                <div className="result-coverage-list">
                  {result.feedback.targets.map(target => (
                    <div className="result-coverage-row" key={target.edgeId}>
                      <span className="result-edge-name">{target.edgeId}</span>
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
            <span className="results-kicker">DRAWING ANALYSIS</span>
            <h3>Combined comparison</h3>
          </div>
        </div>
        <p className="keyboard-note">Dashed lines show the correct target. Each player has a distinct colour. Hover over a result to highlight their drawing.</p>

        <svg viewBox="0 0 1 1" role="img" aria-label="Combined comparison showing the complete correct reference and each player's drawing in a different colour" className="results-comparison-canvas">
          {prompt.referenceEdges.map((edge, i) => <polyline key={`reference-${i}`} points={edge.points.map(p => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#17775c" strokeWidth=".008" />)}
          {finished.challenge.edges.filter(edge => edge.role === 'target').map(edge => <polyline key={edge.id} points={edge.points.map(p => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#64748b" strokeDasharray=".012 .008" strokeWidth=".006" />)}
          {finished.result.players.map((result, index) => {
            const color = ['#e879f9', '#38bdf8', '#fbbf24', '#4ade80'][index % 4]
            const highlighted = hoveredResultId === result.participantId
            const faded = hoveredResultId !== null && !highlighted
            return (
              <g key={result.participantId} opacity={faded ? 0.12 : highlighted ? 1 : 0.8}>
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
            return <span key={result.participantId}><i style={{ background: color }} /> {participant?.label ?? 'Player'}</span>
          })}
        </div>
      </section>
      <p>Refresh to retrieve this same official result.</p>
    </>}
    <p className="keyboard-note">Round: {prompt.roundId}</p>
  </aside></div>
}

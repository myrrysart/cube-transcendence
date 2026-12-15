import { useEffect, useRef, useState } from 'react'
import type { ChatMessage } from '../../core/protocol'
import { api } from './api'

export function RoomChat({ roomId, messages, connected, onProfile }: {
  readonly roomId: string; readonly messages: readonly ChatMessage[];
  readonly connected: boolean; readonly onProfile: (id: string) => void;
}) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const log = useRef<HTMLDivElement>(null)
  const nearBottom = useRef(true)
  const latest = messages[messages.length - 1]?.id
  useEffect(() => {
    if (log.current && nearBottom.current) log.current.scrollTop = log.current.scrollHeight
  }, [latest])

  const send = async () => {
    if (busy || !connected) return
    const message = text.trim()
    if (!message || message.length > 500) { setError('Write a message of 1–500 characters.'); return }
    setBusy(true); setError(''); setStatus('')
    const reply = await api(`/rooms/${roomId}/messages`, 'POST', { text: message })
    setBusy(false)
    if (!reply.ok) { setError(reply.error); return }
    setText(''); setStatus('Message sent.'); nearBottom.current = true
  }

  return <section className="card room-chat" aria-labelledby="chat-heading">
    <h2 id="chat-heading">Room chat</h2>
    <p className="helper">Visible to room members, including new joiners. Showing the latest 50 messages.</p>
    <div className="chat-log" ref={log} role="log" aria-label="Room messages" aria-live="polite" aria-relevant="additions" tabIndex={0} onScroll={event => { const node = event.currentTarget; nearBottom.current = node.scrollHeight - node.scrollTop - node.clientHeight < 60 }}>
      {messages.length === 0 && <p>No messages yet. Say hello!</p>}
      {messages.map(message => <article className="chat-message" key={message.id}><header><button type="button" className="profile-link" onClick={() => onProfile(message.authorId)}>{message.label}</button><time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time></header><p>{message.text}</p></article>)}
    </div>
    <form className="profile-form" onSubmit={event => { event.preventDefault(); void send() }}>
      <label className="creator-field" htmlFor="chat-message">Message<textarea id="chat-message" rows={2} maxLength={500} value={text} disabled={busy} onChange={event => setText(event.target.value)} onKeyDown={event => {
        if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
          event.preventDefault()
          void send()
        }
      }} aria-describedby="chat-help" /></label>
      <p className="helper chat-help" id="chat-help">{text.length}/500 · {connected ? 'Enter to send · Shift + Enter for a new line.' : 'Reconnecting… Your draft is kept.'}</p>
      <button className="primary" disabled={busy || !connected || !text.trim()}>{busy ? 'Sending…' : 'Send message'}</button>
    </form>
    {error && <p className="import-error" role="alert">{error}</p>}
    <p className="helper" role="status">{status}</p>
  </section>
}

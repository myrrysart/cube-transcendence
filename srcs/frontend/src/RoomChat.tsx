import { useEffect, useRef, useState } from 'react'
import type { ChatMessage } from '../../core/protocol'
import { api, localizeApiError } from './api'
import { useLanguage } from './language/LanguageContext'

export function RoomChat({ roomId, messages, connected, onProfile }: {
  readonly roomId: string; readonly messages: readonly ChatMessage[];
  readonly connected: boolean; readonly onProfile: (id: string) => void;
}) {
  const { t, locale } = useLanguage()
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

  useEffect(() => {
    if (!status) return
    const timer = window.setTimeout(() => setStatus(''), 2500)
    return () => window.clearTimeout(timer)
  }, [status])

  const send = async () => {
    if (busy || !connected) return
    const message = text.trim()
    if (!message || message.length > 500) { setError(t('messageLengthError')); return }
    setBusy(true); setError(''); setStatus('')
    const reply = await api(`/rooms/${roomId}/messages`, 'POST', { text: message })
    setBusy(false)
    if (!reply.ok) { setError(localizeApiError(reply.error, t)); return }
    setText(''); setStatus(t('messageSent')); nearBottom.current = true
  }

  return <section className="card room-chat" aria-labelledby="chat-heading">
    <h2 id="chat-heading">{t("roomChat")}</h2>
    <p className="helper">{t("roomChatDescription")}</p>
    <div className="chat-log" ref={log} role="log" aria-label={t("roomMessages")} aria-live="polite" aria-relevant="additions" tabIndex={0} onScroll={event => { const node = event.currentTarget; nearBottom.current = node.scrollHeight - node.scrollTop - node.clientHeight < 60 }}>
      {messages.length === 0 && <p>{t("noMessages")}</p>}
      {messages.map(message => <article className="chat-message" key={message.id}><header><button type="button" className="profile-link" onClick={() => onProfile(message.authorId)}>{message.label}</button><time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}</time></header><p>{message.text}</p></article>)}
    </div>
    <form className="profile-form" onSubmit={event => { event.preventDefault(); void send() }}>
      <label className="creator-field" htmlFor="chat-message">{t("messageLabel")}<textarea id="chat-message" rows={2} maxLength={500} value={text} disabled={busy} onChange={event => { setText(event.target.value); if (status) setStatus('') }} onKeyDown={event => {
        if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
          event.preventDefault()
          void send()
        }
      }} aria-describedby="chat-help" /></label>
      <p className="helper chat-help" id="chat-help">{text.length}/500 · {connected ? t('enterToSend') : t('reconnectingDraft')}</p>
      <button className="primary" disabled={busy || !connected || !text.trim()}>{busy ? t('sending') : t('sendMessage')}</button>
    </form>
    {error && <p className="import-error" role="alert">{error}</p>}
    <p className="helper" role="status">{status}</p>
  </section>
}

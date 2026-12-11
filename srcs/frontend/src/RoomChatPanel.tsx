import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { ChatMessage } from '../../core/protocol';
import { api } from './api';
import { Button } from './components/ui/Button';

export function RoomChatPanel({
  roomId,
  messages,
  connected,
  onOpenProfile,
}: {
  readonly roomId: string | null;
  readonly messages: readonly ChatMessage[];
  readonly connected: boolean;
  readonly onOpenProfile: (userId: string) => void;
}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const logRef = useRef<HTMLDivElement>(null);
  const nearBottomRef = useRef(true);
  const latestId = messages[messages.length - 1]?.id;

  useEffect(() => {
    const node = logRef.current;
    if (node && nearBottomRef.current) node.scrollTop = node.scrollHeight;
  }, [latestId]);

  const sendMessage = async (event: FormEvent) => {
    event.preventDefault();
    if (!roomId || busy || !connected) return;
    const message = text.trim();
    if (!message || message.length > 500) {
      setError('Write a message of 1–500 characters.');
      return;
    }
    setBusy(true);
    setError('');
    const reply = await api(`/rooms/${encodeURIComponent(roomId)}/messages`, 'POST', { text: message });
    setBusy(false);
    if (!reply.ok) {
      setError(reply.error);
      return;
    }
    setText('');
    nearBottomRef.current = true;
  };

  if (!roomId) {
    return (
      <div className="flex flex-1 min-h-0 flex-col items-center justify-center rounded-lg border border-border bg-background p-4 text-center text-xs font-mono text-muted">
        Create or join a room to chat live with room members.
      </div>
    );
  }

  return (
    <div className="flex flex-1 min-h-0 h-full w-full flex-col overflow-hidden rounded-lg border border-border bg-background p-3">
      <div
        ref={logRef}
        role="log"
        aria-label="Room messages"
        aria-live="polite"
        aria-relevant="additions"
        tabIndex={0}
        onScroll={(event) => {
          const node = event.currentTarget;
          nearBottomRef.current = node.scrollHeight - node.scrollTop - node.clientHeight < 60;
        }}
        className="flex-1 min-h-0 space-y-2.5 overflow-y-auto overflow-x-hidden pr-2 text-xs font-mono mb-3"
      >
        {messages.length === 0 && (
          <p className="text-muted">No messages yet. Say hello!</p>
        )}
        {messages.map((message) => (
          <div key={message.id} className="break-words">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onOpenProfile(message.authorId)}
                className="font-bold text-secondary hover:text-primary underline decoration-transparent hover:decoration-primary"
              >
                {message.label}
              </button>
              <time dateTime={message.createdAt} className="text-[10px] text-muted">
                {new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </time>
            </div>
            <p className="mt-0.5 whitespace-pre-wrap text-foreground">{message.text}</p>
          </div>
        ))}
      </div>

      <form onSubmit={(event) => { void sendMessage(event); }} className="mt-auto shrink-0 space-y-1.5">
        <div className="flex gap-2">
          <textarea
            aria-label="Room chat message"
            rows={2}
            maxLength={500}
            value={text}
            disabled={busy}
            onChange={(event) => setText(event.target.value)}
            placeholder={connected ? 'Message room…' : 'Reconnecting…'}
            className="w-full min-w-0 resize-none rounded-lg border border-border bg-surface p-2 text-xs text-foreground focus:border-primary focus:outline-none"
          />
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={busy || !connected || !text.trim()}
            className="shrink-0 self-end px-3"
          >
            {busy ? '…' : 'Send'}
          </Button>
        </div>

        <div className="flex items-center justify-between text-[10px] font-mono text-muted">
          <span>{text.length}/500</span>
          <span>{connected ? 'Latest 50 saved' : 'Reconnecting… draft kept'}</span>
        </div>

        {error && (
          <p role="alert" className="text-[11px] text-red-400">
            {error}
          </p>
        )}
      </form>
    </div>
  );
}

import { useState, FormEvent, useEffect, useRef } from 'react';
import { Button } from '../components/ui/Button';

type ChatMessage = {
  id: number;
  sender: string;
  text: string;
  isSystem: boolean;
};

export default function GlobalChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      sender: 'System',
      text: 'Secure comms established.',
      isSystem: true,
    },
    {
      id: 2,
      sender: 'Anna',
      text: 'Good luck out there.',
      isSystem: false,
    },
  ]);

  const [input, setInput] = useState('');
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = messagesContainerRef.current;

    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages]);

  const sendMessage = (e: FormEvent) => {
    e.preventDefault();

    if (!input.trim()) return;

    const newMessage: ChatMessage = {
      id: Date.now(),
      sender: 'Antor (You)',
      text: input.trim(),
      isSystem: false,
    };

    setMessages((previous) => [...previous, newMessage]);
    setInput('');

    // BACKEND LATER: Emit this message through WebSockets.
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 h-full w-full overflow-hidden bg-slate-950 rounded-lg p-3 border border-slate-800">
      {/* SCROLLABLE MESSAGES */}
      <div
        ref={messagesContainerRef}
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden space-y-3 mb-3 pr-2 text-xs font-mono"
      >
        {messages.map((msg) => (
          <p key={msg.id} className="break-words">
            <span
              className={`font-bold ${
                msg.isSystem ? 'text-emerald-500' : 'text-slate-400'
              }`}
            >
              {msg.sender}:
            </span>{' '}
            <span className="text-slate-200">{msg.text}</span>
          </p>
        ))}
      </div>

      {/* FIXED MESSAGE INPUT */}
      <form
        onSubmit={sendMessage}
        className="flex gap-2 shrink-0 mt-auto"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Broadcast..."
          className="w-full min-w-0 p-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-200 text-xs focus:outline-none focus:border-emerald-500 transition-colors"
        />

        <Button
          type="submit"
          variant="primary"
          size="sm"
          className="px-3 shrink-0"
        >
          Send
        </Button>
      </form>
    </div>
  );
}
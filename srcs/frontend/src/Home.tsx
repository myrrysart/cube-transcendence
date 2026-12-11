import { useEffect, useState, type FormEvent } from 'react';
import { Copy, LogIn, MessageCircle, Plus, Users } from 'lucide-react';
import type {
  ChallengeProjectionFilter,
  ChallengeStyleFilter,
  PlayerProfile,
  RoomView,
} from '../../core/protocol';
import { api } from './api';
import { BackendGameArena } from './BackendGameArena';
import { RoomChatPanel } from './RoomChatPanel';
import { Badge } from './components/ui/Badge';
import { Button } from './components/ui/Button';
import { Card } from './components/ui/Card';

const ROOM_STORAGE_KEY = 'cube-room';
const UUID_PATTERN = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

export function Home({
  currentUserId,
  onOpenProfile,
  onRoomChange,
}: {
  readonly currentUserId: string;
  readonly onOpenProfile: (userId: string) => void;
  readonly onRoomChange?: (roomId: string | null) => void;
}) {
  const [roomId, setRoomId] = useState<string | null>(() => localStorage.getItem(ROOM_STORAGE_KEY));
  const [room, setRoom] = useState<RoomView | null>(null);
  const [roomIdInput, setRoomIdInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [connection, setConnection] = useState<'Disconnected' | 'Connecting…' | 'Connected' | 'Reconnecting…'>('Disconnected');
  const [friendsOnline, setFriendsOnline] = useState<number>(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    onRoomChange?.(roomId);
  }, [roomId, onRoomChange]);

  useEffect(() => {
    const state = { stopped: false };
    const refreshFriends = async () => {
      const reply = await api<{ readonly players: readonly PlayerProfile[] }>('/friends');
      if (state.stopped || !reply.ok) return;
      setFriendsOnline(reply.data.players.filter((person) => person.online).length);
    };
    void refreshFriends();
    const timer = window.setInterval(() => { void refreshFriends(); }, 15000);
    return () => {
      state.stopped = true;
      window.clearInterval(timer);
    };
  }, [currentUserId]);

  useEffect(() => {
    if (!roomId) {
      setConnection('Disconnected');
      return;
    }

    const state = { stopped: false, socket: undefined as WebSocket | undefined, timer: 0, attempts: 0 };

    const connect = () => {
      if (state.stopped) return;
      setConnection('Connecting…');
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const socket = new WebSocket(`${protocol}//${window.location.host}/api/events?roomId=${encodeURIComponent(roomId)}`);
      state.socket = socket;

      socket.onopen = () => {
        state.attempts = 0;
        setConnection('Connected');
      };

      socket.onmessage = (event) => {
        void Promise.resolve(String(event.data)).then((raw) => {
          const snapshot = JSON.parse(raw) as { readonly type?: string; readonly room?: RoomView };
          if (snapshot.type === 'room.snapshot' && snapshot.room?.roomId === roomId) {
            setRoom(snapshot.room);
          }
        }).catch(() => socket.close(1002, 'Invalid server message.'));
      };

      socket.onerror = () => socket.close();

      socket.onclose = (event) => {
        if (state.stopped) return;
        if (event.code === 1008) {
          setError('Your session or room membership ended. Sign in or leave this room.');
          setConnection('Disconnected');
          return;
        }
        setConnection('Reconnecting…');
        state.attempts += 1;
        state.timer = window.setTimeout(connect, Math.min(5000, 500 * state.attempts));
      };
    };

    void api<RoomView>(`/rooms/${encodeURIComponent(roomId)}`).then((reply) => {
      if (state.stopped) return;
      if (!reply.ok) {
        if (reply.status === 404) {
          localStorage.removeItem(ROOM_STORAGE_KEY);
          setRoomId(null);
          setRoom(null);
        }
        setError(reply.error);
        return;
      }
      setRoom(reply.data);
      connect();
    });

    return () => {
      state.stopped = true;
      window.clearTimeout(state.timer);
      state.socket?.close();
    };
  }, [currentUserId, roomId]);

  const createRoom = async () => {
    setLoading(true);
    setError('');
    setNotice('');
    const reply = await api<RoomView>('/rooms', 'POST');
    setLoading(false);
    if (!reply.ok) {
      setError(reply.error);
      return;
    }
    localStorage.setItem(ROOM_STORAGE_KEY, reply.data.roomId);
    setRoom(reply.data);
    setRoomId(reply.data.roomId);
    setRoomIdInput('');
    setNotice('Your lobby has been created.');
  };

  const joinRoom = async (event: FormEvent) => {
    event.preventDefault();
    const targetId = roomIdInput.trim();
    if (!UUID_PATTERN.test(targetId)) {
      setError('Enter a complete room ID.');
      return;
    }
    setLoading(true);
    setError('');
    setNotice('');
    const reply = await api<RoomView>(`/rooms/${encodeURIComponent(targetId)}/join`, 'POST');
    setLoading(false);
    if (!reply.ok) {
      setError(reply.error);
      return;
    }
    localStorage.setItem(ROOM_STORAGE_KEY, reply.data.roomId);
    setRoom(reply.data);
    setRoomId(reply.data.roomId);
    setRoomIdInput('');
    setNotice('You joined the lobby.');
  };

  const runRoomAction = async (path: string, body?: unknown) => {
    setError('');
    setNotice('');
    const reply = await api<RoomView>(path, 'POST', body);
    if (!reply.ok) {
      setError(reply.error);
      return;
    }
    setRoom(reply.data);
  };

  const leaveRoom = async () => {
    if (roomId) {
      const reply = await api(`/rooms/${encodeURIComponent(roomId)}/leave`, 'POST');
      if (!reply.ok && reply.status !== 404 && reply.status !== 401) {
        setError(reply.error);
        return;
      }
    }
    localStorage.removeItem(ROOM_STORAGE_KEY);
    setRoomId(null);
    setRoom(null);
    setError('');
    setNotice('You left the lobby.');
  };

  const copyRoomId = () => {
    if (!room || !navigator.clipboard) return;
    void navigator.clipboard.writeText(room.roomId).then(() => setNotice('Room ID copied to clipboard.'));
  };

  const connectedMembers = room ? room.members.filter((member) => member.connected).length : 0;
  const isHost = Boolean(room && room.hostId === currentUserId);
  const activeRound = Boolean(room?.prompt && room.publication?.status !== 'complete');

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden">
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-[1fr_320px]">
        <div className="flex min-h-0 flex-col gap-3 overflow-hidden">
          <Card className="shrink-0 border border-primary/20 bg-surface/85 p-4 backdrop-blur-md">
            {!room ? (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-display text-sm font-bold uppercase tracking-wider text-foreground">
                    Multiplayer Lobby
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    Create a 1–4 player room or join with a Room ID.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" variant="primary" size="sm" isLoading={loading} onClick={() => void createRoom()}>
                    <Plus size={14} className="mr-1.5" />
                    Create Room
                  </Button>

                  <form onSubmit={(event) => { void joinRoom(event); }} className="flex items-center gap-2">
                    <input
                      aria-label="Room ID"
                      value={roomIdInput}
                      onChange={(event) => setRoomIdInput(event.target.value)}
                      placeholder="Paste Room ID…"
                      className="h-8 w-44 sm:w-56 rounded-md border border-border bg-background px-2.5 text-xs text-foreground placeholder:text-muted focus:border-primary focus:outline-none"
                    />
                    <Button type="submit" variant="secondary" size="sm" disabled={loading}>
                      <LogIn size={14} className="mr-1" />
                      Join
                    </Button>
                  </form>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                      Active Room ID ({connection})
                    </span>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2">
                      <code className="break-all rounded bg-background px-2 py-0.5 text-xs text-secondary">
                        {room.roomId}
                      </code>
                      <Button type="button" variant="ghost" size="sm" onClick={copyRoomId}>
                        <Copy size={13} className="mr-1" /> Copy
                      </Button>
                    </div>
                  </div>

                  <Badge variant={activeRound ? 'warning' : 'success'}>
                    {activeRound ? 'ROUND ACTIVE' : 'WAITING'}
                  </Badge>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs text-muted">
                  <span>
                    {room.members.length}/4 players · {connectedMembers} connected
                    {isHost ? ' · You are host' : ''}
                  </span>
                  <span>Share this ID with up to three other players.</span>
                </div>
              </div>
            )}

            {error && (
              <p role="alert" className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-xs text-red-400">
                {error}
              </p>
            )}

            {notice && !error && (
              <p role="status" className="mt-3 rounded-lg border border-secondary/20 bg-secondary/10 p-2 text-xs text-secondary">
                {notice}
              </p>
            )}
          </Card>

          <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
            {room ? (
              <BackendGameArena
                key={room.roomId}
                room={room}
                currentUserId={currentUserId}
                onReadyChange={(ready) => runRoomAction(`/rooms/${encodeURIComponent(room.roomId)}/ready`, { ready })}
                onSettingsChange={(style: ChallengeStyleFilter, projection: ChallengeProjectionFilter) =>
                  runRoomAction(`/rooms/${encodeURIComponent(room.roomId)}/settings`, { style, projection })
                }
                onStart={() => runRoomAction(`/rooms/${encodeURIComponent(room.roomId)}/start`)}
                onLeave={leaveRoom}
                onOpenProfile={onOpenProfile}
              />
            ) : (
              <div className="relative flex h-full min-h-[280px] flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed border-primary/30 bg-surface/60 p-6 text-center">
                <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-primary/10 blur-[90px]" />
                <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-secondary/10 blur-[90px]" />

                <div className="relative z-10 flex flex-col items-center">
                  <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 shadow-lg shadow-primary/10">
                    <Users size={26} className="text-primary" />
                  </div>

                  <h2 className="font-display text-lg font-black text-foreground">
                    Your Game Space
                  </h2>

                  <p className="mt-2 max-w-sm text-xs text-muted">
                    Create a lobby or join another player&apos;s room to select from 735 approved perspective and fisheye cube challenges.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        <aside className="flex min-h-0 flex-col gap-3">
          <Card className="shrink-0 border border-primary/15 bg-surface/85 p-3 backdrop-blur-md">
            <div className="mb-3 border-b border-border pb-2">
              <h3 className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-foreground">
                <Users size={14} className="text-primary" />
                Player Activity
              </h3>
            </div>

            <div className="flex w-full flex-row flex-nowrap gap-2">
              <div className="min-w-0 flex-1 rounded-lg border border-secondary/20 bg-secondary/10 p-2">
                <p className="text-[10px] font-semibold uppercase text-secondary">
                  In Room
                </p>
                <p className="mt-1 text-xl font-bold text-foreground">
                  {room ? `${connectedMembers}/${room.members.length}` : '—'}
                </p>
              </div>

              <div className="min-w-0 flex-1 rounded-lg border border-primary/20 bg-primary/10 p-2">
                <p className="text-[10px] font-semibold uppercase text-primary">
                  Friends Online
                </p>
                <p className="mt-1 text-xl font-bold text-foreground">
                  {friendsOnline}
                </p>
              </div>
            </div>
          </Card>

          <Card className="flex min-h-0 flex-1 flex-col overflow-hidden border border-primary/15 bg-surface/85 p-3 backdrop-blur-md">
            <div className="mb-2 flex shrink-0 items-center justify-between border-b border-border pb-2">
              <h3 className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-foreground">
                <MessageCircle size={14} className="text-primary" />
                Room Chat
              </h3>
              <span className="font-mono text-[9px] text-muted uppercase">
                {room ? connection : 'NO ROOM'}
              </span>
            </div>

            <RoomChatPanel
              roomId={room?.roomId ?? null}
              messages={room?.messages ?? []}
              connected={connection === 'Connected'}
              onOpenProfile={onOpenProfile}
            />
          </Card>
        </aside>
      </div>
    </div>
  );
}

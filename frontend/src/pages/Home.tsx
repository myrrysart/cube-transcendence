import { useEffect, useRef, useState } from 'react';
import type { RetryChallenge } from './Profile';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Users, Plus, MessageCircle, Copy, LogIn } from 'lucide-react';
import GlobalChat from '../features/GlobalChat';
import BackendGameArena from './BackendGameArena';
import { api, type ApiRoomView } from '../services/api';
import { socketService } from '../services/socket';

interface HomeProps {
  currentUserId: string;
  currentUserName: string;
  onNavigateProfile?: (userId: string) => void;
  friendStatuses: Record<string, 'pending' | 'friends'>;
  retryChallenge: RetryChallenge | null;
  onRetryChallengeHandled: () => void;
}

export default function Home({
  currentUserId,
  currentUserName,
  retryChallenge,
  onRetryChallengeHandled,
}: HomeProps) {
  const [room, setRoom] = useState<ApiRoomView | null>(null);
  const [roomIdInput, setRoomIdInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const handledRetryRef = useRef(false);

  // Connect to the room's read-only WebSocket snapshots.
  useEffect(() => {
    if (!room) return;

    const updateRoom = (data: unknown) => {
      if (!data || typeof data !== 'object') return;

      const snapshot = data as ApiRoomView;

      if (snapshot.roomId === room.roomId) {
        setRoom(snapshot);
      }
    };

    const unsubscribeSnapshot = socketService.on(
      'room.snapshot',
      updateRoom
    );

    const unsubscribeOpen = socketService.on('open', () => {
      api.getRoom(room.roomId)
        .then(setRoom)
        .catch((err: unknown) => {
          setError(
            err instanceof Error
              ? err.message
              : 'Could not refresh the room.'
          );
        });
    });

    socketService.connect(room.roomId);

    return () => {
      unsubscribeSnapshot();
      unsubscribeOpen();
      socketService.disconnect();
    };
  }, [room?.roomId]);

  async function createRoom(): Promise<void> {
    setLoading(true);
    setError('');
    setNotice('');

    try {
      const createdRoom = await api.createRoom();
      setRoom(createdRoom);
      setRoomIdInput('');
      setNotice('Your lobby has been created.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not create the room.'
      );
    } finally {
      setLoading(false);
    }
  }

  async function joinRoom(): Promise<void> {
    const roomId = roomIdInput.trim();

    if (!roomId) {
      setError('Enter a room ID first.');
      return;
    }

    setLoading(true);
    setError('');
    setNotice('');

    try {
      const joinedRoom = await api.joinRoom(roomId);
      setRoom(joinedRoom);
      setNotice('You joined the lobby.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not join the room.'
      );
    } finally {
      setLoading(false);
    }
  }

  async function leaveRoom(): Promise<void> {
    if (!room) return;

    setLoading(true);
    setError('');

    try {
      await api.leaveRoom(room.roomId);
      socketService.disconnect();
      setRoom(null);
      setNotice('You left the lobby.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not leave the room.'
      );
    } finally {
      setLoading(false);
    }
  }

  async function changeReady(ready: boolean): Promise<void> {
    if (!room) return;

    const updatedRoom = await api.setRoomReady(room.roomId, ready);
    setRoom(updatedRoom);
  }

  async function startRoom(): Promise<void> {
    if (!room) return;

    const updatedRoom = await api.startRoom(room.roomId);
    setRoom(updatedRoom);
  }

  // Retry Challenge currently creates a normal backend lobby.
  // The backend currently provides one development challenge.
  useEffect(() => {
    if (!retryChallenge) {
      handledRetryRef.current = false;
      return;
    }

    if (handledRetryRef.current) return;

    handledRetryRef.current = true;

    api.createRoom()
      .then((createdRoom) => {
        setRoom(createdRoom);
        setError('');
        setNotice(
          'A new lobby was created. The backend currently uses its default challenge.'
        );
      })
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : 'Could not create the lobby.'
        );
      })
      .finally(() => {
        onRetryChallengeHandled();
      });
  }, [retryChallenge, onRetryChallengeHandled]);

  async function copyRoomId(): Promise<void> {
    if (!room) return;

    try {
      await navigator.clipboard.writeText(room.roomId);
      setNotice('Room ID copied to clipboard.');
    } catch {
      setError('Could not copy the room ID. Select and copy it manually.');
    }
  }

  const isHost = room?.hostId === currentUserId;
  const connectedMembers = room?.members.filter(
    (member) => member.connected
  ).length ?? 0;

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-3">
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-hidden lg:grid-cols-3">
        <div className="flex min-h-0 flex-col gap-3 lg:col-span-2">
          {/* Real backend lobby controls */}
          <Card className="shrink-0 border border-fuchsia-500/20 bg-[#160f2b]/85 p-3 shadow-[0_0_25px_rgba(217,70,239,0.05)] backdrop-blur-md">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 font-display text-sm font-bold text-white">
                  <Users size={16} className="text-fuchsia-400" />
                  Multiplayer Lobby
                </h2>
                <p className="mt-1 text-[10px] text-purple-300/50">
                  Welcome, {currentUserName}. Create a lobby or join a friend.
                </p>
              </div>

              {room && (
                <Badge variant="success">IN ROOM</Badge>
              )}
            </div>

            {!room ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-fuchsia-500/15 bg-[#0b0718]/80 p-3">
                  <h3 className="mb-2 text-xs font-bold text-white">
                    Create a lobby
                  </h3>
                  <p className="mb-3 text-[10px] text-purple-300/50">
                    Start a new room and share its ID with another player.
                  </p>
                  <Button
                    size="sm"
                    onClick={() => void createRoom()}
                    disabled={loading}
                    className="w-full"
                  >
                    <Plus size={14} />
                    {loading ? 'Creating...' : 'Create Lobby'}
                  </Button>
                </div>

                <div className="rounded-lg border border-cyan-500/15 bg-[#0b0718]/80 p-3">
                  <h3 className="mb-2 text-xs font-bold text-white">
                    Join a lobby
                  </h3>
                  <p className="mb-3 text-[10px] text-purple-300/50">
                    Enter the room ID shared by the host.
                  </p>

                  <input
                    value={roomIdInput}
                    onChange={(event) => setRoomIdInput(event.target.value)}
                    placeholder="Paste room UUID..."
                    className="mb-2 h-9 w-full rounded-lg border border-cyan-500/20 bg-[#160f2b] px-3 text-xs text-white placeholder:text-purple-300/30 outline-none focus:border-cyan-400"
                  />

                  <Button
                    size="sm"
                    onClick={() => void joinRoom()}
                    disabled={loading || !roomIdInput.trim()}
                    className="w-full"
                  >
                    <LogIn size={14} />
                    {loading ? 'Joining...' : 'Join Lobby'}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-fuchsia-500/15 bg-[#0b0718]/80 p-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase text-purple-300/50">
                      Room ID
                    </p>
                    <p className="mt-1 break-all font-mono text-xs text-cyan-300">
                      {room.roomId}
                    </p>
                  </div>

                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void copyRoomId()}
                  >
                    <Copy size={13} />
                    Copy ID
                  </Button>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-fuchsia-500/10 pt-3">
                  <span className="text-[10px] text-purple-300/60">
                    {room.members.length}/4 players
                    {' · '}
                    {connectedMembers} connected
                    {isHost ? ' · You are host' : ''}
                  </span>

                  <Badge variant="success">
                    {room.prompt ? 'ROUND ACTIVE' : 'WAITING'}
                  </Badge>
                </div>
              </div>
            )}

            {error && (
              <p className="mt-3 rounded-lg border border-red-500/20 bg-red-950/20 p-2 text-xs text-red-300">
                {error}
              </p>
            )}

            {notice && !error && (
              <p className="mt-3 rounded-lg border border-cyan-500/20 bg-cyan-950/20 p-2 text-xs text-cyan-300">
                {notice}
              </p>
            )}
          </Card>

          {/* Backend game arena */}
          <div className="min-h-0 flex-1 overflow-y-auto">
            {room ? (
              <BackendGameArena
                key={room.roomId}
                room={room}
                currentUserId={currentUserId}
                onReadyChange={changeReady}
                onStart={startRoom}
                onLeave={leaveRoom}
              />
            ) : (
              <div className="relative flex h-full min-h-[250px] flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed border-fuchsia-500/30 bg-[#160f2b]/60 p-6 text-center">
                <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-fuchsia-500/10 blur-[90px]" />
                <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-cyan-500/10 blur-[90px]" />

                <div className="relative z-10 flex -translate-y-6 flex-col items-center">
                  <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-fuchsia-400/30 bg-fuchsia-500/10 shadow-[0_0_25px_rgba(217,70,239,0.15)]">
                    <Users size={26} className="text-fuchsia-400" />
                  </div>

                  <h2 className="font-display text-lg font-black text-white">
                    Your Game Space
                  </h2>

                  <p className="mt-2 max-w-sm text-xs text-purple-200/50">
                    Create a lobby or join another player's room to start
                    a multiplayer challenge.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right sidebar */}
        <aside className="flex min-h-0 flex-col gap-3">
          <Card className="shrink-0 border border-fuchsia-500/15 bg-[#160f2b]/85 p-3 backdrop-blur-md">
            <div className="mb-3 flex items-center justify-between border-b border-fuchsia-500/15 pb-2">
              <h3 className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-white">
                <Users size={14} className="text-fuchsia-400" />
                Room Status
              </h3>
              <Badge variant={room ? 'success' : 'info'}>
                {room ? 'Connected' : 'No room'}
              </Badge>
            </div>

            {room ? (
              <div className="space-y-2">
                {room.members.map((member) => (
                  <div
                    key={member.userId}
                    className="flex items-center justify-between gap-2 rounded-lg border border-fuchsia-500/10 bg-[#0b0718]/80 p-2"
                  >
                    <span className="truncate text-xs text-purple-100/80">
                      {member.label}
                      {member.userId === currentUserId ? ' (You)' : ''}
                      {member.userId === room.hostId ? ' ★' : ''}
                    </span>
                    <span
                      className={`shrink-0 text-[10px] ${
                        member.connected ? 'text-cyan-400' : 'text-red-400'
                      }`}
                    >
                      {member.connected ? 'Online' : 'Offline'}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-purple-300/50">
                You are not currently in a room.
              </p>
            )}
          </Card>

          {/* Global Chat */}
          <Card className="flex min-h-0 flex-1 flex-col overflow-hidden border border-fuchsia-500/15 bg-[#160f2b]/85 p-3 backdrop-blur-md">
            <div className="mb-2 flex shrink-0 items-center justify-between border-b border-fuchsia-500/15 pb-2">
              <h3 className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-white">
                <MessageCircle size={14} className="text-fuchsia-400" />
                Global Chat
              </h3>
              <span className="font-mono text-[9px] text-purple-300/40">
                EXISTING CHAT
              </span>
            </div>

            <div className="min-h-0 flex-1 overflow-hidden">
              <GlobalChat />
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}

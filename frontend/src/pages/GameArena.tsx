import {
  useState,
  useEffect,
  useRef,
  type MouseEvent,
  type FormEvent,
} from 'react';
import { Button } from '../components/ui/Button';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import GameInvite from '../features/GameInvite';
import {
  UserPlus,
  X,
  Send,
  Users,
  Check,
  Search,
  ArrowLeft,
  Clock,
  Eye,
  Pencil,
  Eraser,
  Trash2,
} from 'lucide-react';

type Pilot = {
  id: string;
  name: string;
  isReady: boolean;
};

type AvailablePilot = {
  id: string;
  name: string;
  status: 'In Lobby' | 'In Match';
};

type InviteResponse = {
  playerId: string;
  status: 'accepted' | 'declined';
};

type DrawingTool = 'pen' | 'eraser';

export type GameState = 'waiting' | 'starting' | 'playing' | 'results';

export interface SpectatorRoom {
  id: number;
  host: string;
  members: string[];
  players: number;
  mode: string;
  challenge?: string;
  gameState?: GameState;
  timer?: number;
}

interface GameArenaProps {
  room: SpectatorRoom;
  currentUserId: string;
  currentUserName: string;
  friendStatuses: Record<string, 'pending' | 'friends'>;
  isSpectator?: boolean;
  startImmediately?: boolean;
  onNavigateProfile?: (userId: string) => void;
  onLeaveRoom: () => void;
  onGameStateChange: (
    gameState: GameState,
    timer: number,
    players: number
  ) => void;
}

const availablePilots: AvailablePilot[] = [
  { id: '2', name: 'Anna', status: 'In Lobby' },
  { id: '3', name: 'Wassem', status: 'In Match' },
  { id: '4', name: 'Himel', status: 'In Lobby' },
  { id: '5', name: 'Alex', status: 'In Lobby' },
  { id: '6', name: 'Sarah', status: 'In Match' },
  { id: '7', name: 'Daniel', status: 'In Lobby' },
  { id: '8', name: 'Maya', status: 'In Lobby' },
  { id: '9', name: 'Oliver', status: 'In Match' },
  { id: '10', name: 'Liam', status: 'In Lobby' },
  { id: '11', name: 'Sophia', status: 'In Lobby' },
];

function createInitialPilots(
  room: SpectatorRoom,
  isSpectator: boolean,
  currentUserId: string,
  currentUserName: string
): (Pilot | null)[] {
  if (!isSpectator) {
    return [
      {
        id: currentUserId,
        name: `${currentUserName} (You)`,
        isReady: false,
      },
      null,
      null,
      null,
    ];
  }

  const names = [room.host, ...room.members].slice(0, 4);

  while (names.length < Math.min(room.players, 4)) {
    names.push(`Pilot ${names.length + 1}`);
  }

  const players: (Pilot | null)[] = names.map((name, index) => ({
    id: `room-${room.id}-player-${index}`,
    name,
    isReady: true,
  }));

  while (players.length < 4) {
    players.push(null);
  }

  return players;
}

export default function GameArena({
  room,
  currentUserId,
  currentUserName,
  friendStatuses,
  isSpectator = false,
  startImmediately = false,
  onNavigateProfile,
  onLeaveRoom,
  onGameStateChange,
}: GameArenaProps) {
  const [gameState, setGameState] = useState<GameState>(
    isSpectator
      ? room.gameState ?? 'playing'
      : startImmediately
        ? 'starting'
        : room.gameState ?? 'waiting'
  );

  const [pilots, setPilots] = useState<(Pilot | null)[]>(() =>
    createInitialPilots(
      room,
      isSpectator,
      currentUserId,
      currentUserName
    )
  );

  const [pendingInvites, setPendingInvites] = useState<string[]>([]);
  const [declinedInvites, setDeclinedInvites] = useState<string[]>([]);
  const [showPlayerList, setShowPlayerList] = useState(false);
  const [playerSearch, setPlayerSearch] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [startCountdown, setStartCountdown] = useState(3);
  const [timer, setTimer] = useState(room.timer ?? 30);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawingTool, setDrawingTool] = useState<DrawingTool>('pen');

  const occupiedPilots = pilots.filter(
    (pilot): pilot is Pilot => pilot !== null
  );

  const friends = availablePilots.filter(
    (pilot) => friendStatuses[pilot.id] === 'friends'
  );

  const searchResults = availablePilots.filter((pilot) => {
    const query = searchQuery.toLowerCase().trim();

    return (
      pilot.name.toLowerCase().includes(query) &&
      !declinedInvites.includes(pilot.id)
    );
  });

  useEffect(() => {
    onGameStateChange(gameState, timer, occupiedPilots.length);
  }, [gameState, timer, occupiedPilots.length]);

  const isPilotSelected = (pilotId: string) =>
    pilots.some((pilot) => pilot?.id === pilotId);

  const sendInvite = (pilot: AvailablePilot) => {
    if (isSpectator) return;
    if (pilot.status === 'In Match') return;
    if (isPilotSelected(pilot.id)) return;
    if (pendingInvites.includes(pilot.id)) return;
    if (occupiedPilots.length >= 4) return;

    setPendingInvites((previous) => [...previous, pilot.id]);
  };

  useEffect(() => {
    if (isSpectator) return;

    const handleInviteResponse = (event: Event) => {
      const customEvent = event as CustomEvent<InviteResponse>;
      const { playerId, status } = customEvent.detail;

      setPendingInvites((previous) =>
        previous.filter((id) => id !== playerId)
      );

      if (status === 'declined') {
        setDeclinedInvites((previous) =>
          previous.includes(playerId)
            ? previous
            : [...previous, playerId]
        );
        return;
      }

      const acceptedPlayer = availablePilots.find(
        (pilot) => pilot.id === playerId
      );

      if (!acceptedPlayer) return;

      setPilots((previous) => {
        if (previous.some((pilot) => pilot?.id === playerId)) {
          return previous;
        }

        const emptyIndex = previous.findIndex(
          (pilot, index) => index > 0 && pilot === null
        );

        if (emptyIndex === -1) return previous;

        const updated = [...previous];
        updated[emptyIndex] = {
          id: acceptedPlayer.id,
          name: acceptedPlayer.name,
          isReady: false,
        };

        return updated;
      });
    };

    window.addEventListener('arena:invite-response', handleInviteResponse);

    return () => {
      window.removeEventListener(
        'arena:invite-response',
        handleInviteResponse
      );
    };
  }, [isSpectator]);

  const removePilot = (slotIndex: number) => {
    if (isSpectator || slotIndex === 0 || gameState !== 'waiting') {
      return;
    }

    setPilots((previous) =>
      previous.map((pilot, index) =>
        index === slotIndex ? null : pilot
      )
    );
  };

  const toggleReady = () => {
    if (isSpectator) return;

    const updated = pilots.map((pilot, index) =>
      index === 0 && pilot
        ? { ...pilot, isReady: !pilot.isReady }
        : pilot
    );

    setPilots(updated);

    const occupied = updated.filter(
      (pilot): pilot is Pilot => pilot !== null
    );

    if (occupied.length >= 1 && occupied.every((pilot) => pilot.isReady)) {
      setStartCountdown(3);
      setTimer(30);
      setGameState('starting');
    }
  };

  useEffect(() => {
    if (gameState !== 'starting') return;

    if (startCountdown > 0) {
      const countdown = setTimeout(() => {
        setStartCountdown((previous) => previous - 1);
      }, 1000);

      return () => clearTimeout(countdown);
    }

    setGameState('playing');
  }, [startCountdown, gameState]);

  useEffect(() => {
    if (gameState !== 'playing') return;

    if (timer > 0) {
      const countdown = setTimeout(() => {
        setTimer((previous) => previous - 1);
      }, 1000);

      return () => clearTimeout(countdown);
    }

    setGameState('results');
  }, [timer, gameState]);

  const startDrawing = (event: MouseEvent<HTMLCanvasElement>) => {
    if (isSpectator) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const context = canvas.getContext('2d');
    if (!context) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    context.beginPath();
    context.moveTo(
      (event.clientX - rect.left) * scaleX,
      (event.clientY - rect.top) * scaleY
    );

    setIsDrawing(true);
  };

  const draw = (event: MouseEvent<HTMLCanvasElement>) => {
    if (isSpectator || !isDrawing) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const context = canvas.getContext('2d');
    if (!context) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    context.lineTo(
      (event.clientX - rect.left) * scaleX,
      (event.clientY - rect.top) * scaleY
    );

    if (drawingTool === 'eraser') {
      context.globalCompositeOperation = 'destination-out';
      context.lineWidth = 28;
    } else {
      context.globalCompositeOperation = 'source-over';
      context.strokeStyle = '#ff2d95';
      context.lineWidth = 4;
    }

    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.stroke();
  };

  const stopDrawing = () => setIsDrawing(false);

  const clearCanvas = () => {
    if (isSpectator) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const context = canvas.getContext('2d');
    if (context) {
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.globalCompositeOperation = 'source-over';
    }
  };

  const resetMatch = () => {
    if (isSpectator) return;

    setGameState('waiting');
    setStartCountdown(3);
    setTimer(30);
    setShowPlayerList(false);
    setPendingInvites([]);
    setDeclinedInvites([]);
    setDrawingTool('pen');

    setPilots((previous) =>
      previous.map((pilot) =>
        pilot ? { ...pilot, isReady: false } : null
      )
    );

    clearCanvas();
  };

  const renderPlayer = (pilot: AvailablePilot) => {
    const alreadySelected = isPilotSelected(pilot.id);
    const alreadyPending = pendingInvites.includes(pilot.id);
    const isBusy = pilot.status === 'In Match';
    const isFull = occupiedPilots.length >= 4;

    return (
      <div
        key={pilot.id}
        className="flex items-center justify-between gap-3 rounded-lg bg-[#10091f]/80 border border-purple-500/20 p-2"
      >
        <div className="flex items-center gap-3 min-w-0">
          <Avatar
            fallback={pilot.name.substring(0, 2).toUpperCase()}
            size="sm"
          />

          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-200 truncate">
              {pilot.name}
            </p>

            <p className="text-[9px] font-mono uppercase text-slate-400">
              {alreadySelected
                ? 'In Lobby'
                : alreadyPending
                  ? 'Invitation Pending'
                  : pilot.status}
            </p>
          </div>
        </div>

        <Button
          size="sm"
          variant={alreadySelected || alreadyPending ? 'secondary' : 'primary'}
          disabled={alreadySelected || alreadyPending || isBusy || isFull}
          onClick={() => sendInvite(pilot)}
          className="h-8 px-3 shrink-0"
        >
          {alreadySelected ? (
            <Check size={13} />
          ) : alreadyPending ? (
            'Pending'
          ) : isBusy ? (
            'Busy'
          ) : isFull ? (
            'Full'
          ) : (
            <Send size={13} />
          )}
        </Button>
      </div>
    );
  };

  return (
    <div className="h-full min-h-0 rounded-xl border border-pink-500/25 bg-[#190f2b]/85 shadow-[0_0_25px_rgba(255,45,149,0.08)] flex flex-col overflow-hidden">
      {/* GAME SPACE HEADER */}
      <div className="shrink-0 flex items-center justify-between gap-3 border-b border-pink-500/20 bg-[#130b22]/80 px-3 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold font-display tracking-wide text-pink-100">
              ROOM_{String(room.id).padStart(2, '0')}
            </span>

            <Badge variant={isSpectator ? 'warning' : 'success'}>
              {isSpectator
                ? 'Spectating'
                : gameState === 'waiting'
                  ? 'Lobby'
                  : gameState === 'starting'
                    ? 'Starting'
                    : gameState === 'playing'
                      ? 'Live'
                      : 'Finished'}
            </Badge>
          </div>

          <p className="text-[10px] text-purple-300/60 mt-1">
            Hosted by {room.host} · {room.mode}
            {room.challenge && ` · ${room.challenge}`}
          </p>
        </div>

        <Button
          size="sm"
          variant="secondary"
          onClick={onLeaveRoom}
          className="h-7 px-2 text-[10px]"
        >
          <ArrowLeft size={13} />
          {isSpectator ? 'Leave Spectating' : 'Leave'}
        </Button>
      </div>

      {/* WAITING LOBBY */}
      {gameState === 'waiting' && (
        <div className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col items-center gap-3">
          <div className="text-center">
            <p className="text-[10px] font-mono tracking-widest text-pink-400 uppercase">
              Challenge Lobby
            </p>

            <h2 className="text-lg font-black text-white mt-1">
              Get Ready
            </h2>

            <p className="text-[10px] text-purple-200/50 mt-1">
              The challenge starts when everyone is ready.
              You can also start alone.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 w-full max-w-xl">
            {pilots.map((pilot, index) => (
              <div
                key={index}
                className={`relative min-h-[105px] p-3 rounded-xl border flex flex-col items-center justify-center gap-2 ${
                  pilot
                    ? pilot.isReady
                      ? 'border-pink-500/70 bg-pink-500/10 shadow-[0_0_15px_rgba(255,45,149,0.08)]'
                      : 'border-purple-500/25 bg-[#10091f]/70'
                    : 'border-dashed border-purple-500/25 bg-[#10091f]/30'
                }`}
              >
                {pilot ? (
                  <>
                    {!isSpectator && index > 0 && (
                      <button
                        type="button"
                        onClick={() => removePilot(index)}
                        className="absolute top-2 right-2 text-purple-300/50 hover:text-red-400"
                        aria-label={`Remove ${pilot.name}`}
                      >
                        <X size={13} />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onNavigateProfile?.(pilot.id)}
                      className="flex flex-col items-center gap-1"
                    >
                      <Avatar
                        fallback={pilot.name.substring(0, 2).toUpperCase()}
                        size="sm"
                      />

                      <span className="text-[10px] text-slate-200">
                        {pilot.name}
                      </span>
                    </button>

                    {!isSpectator && index === 0 ? (
                      <Button
                        size="sm"
                        variant={pilot.isReady ? 'primary' : 'secondary'}
                        onClick={toggleReady}
                        className="w-full h-7 justify-center text-[10px]"
                      >
                        {pilot.isReady ? 'READY ✓' : 'READY'}
                      </Button>
                    ) : (
                      <span
                        className={`text-[9px] font-mono ${
                          pilot.isReady
                            ? 'text-pink-400'
                            : 'text-cyan-300'
                        }`}
                      >
                        {pilot.isReady ? 'READY' : 'NOT READY'}
                      </span>
                    )}
                  </>
                ) : isSpectator ? (
                  <span className="text-[10px] text-purple-300/40">
                    Empty slot
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowPlayerList(true)}
                    className="flex flex-col items-center gap-2 text-purple-300/50 hover:text-cyan-300"
                  >
                    <UserPlus size={20} />
                    <span className="text-[10px] font-bold uppercase">
                      Invite Player
                    </span>
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 text-[10px] text-purple-200/50 font-mono">
            <Users size={13} />
            {occupiedPilots.length}/4 players
            {isSpectator && (
              <span className="text-cyan-300">· Spectator view</span>
            )}
            {!isSpectator && pendingInvites.length > 0 && (
              <span className="text-cyan-300">
                · {pendingInvites.length} pending invitation(s)
              </span>
            )}
          </div>

          {!isSpectator && (
            <div className="w-full max-w-xl">
              <GameInvite roomId={String(room.id)} />
            </div>
          )}

          {!isSpectator && showPlayerList && (
            <div className="w-full max-w-xl rounded-xl border border-cyan-500/30 bg-[#10091f] p-3 space-y-3 shadow-[0_0_20px_rgba(32,221,245,0.06)]">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-white">
                    Invite Players
                  </h3>
                  <p className="text-[9px] text-purple-200/50">
                    Search players or invite available friends.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowPlayerList(false)}
                  className="text-purple-300/50 hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>

              <form
                onSubmit={(event: FormEvent) => {
                  event.preventDefault();
                  setSearchQuery(playerSearch);
                }}
                className="flex gap-2"
              >
                <input
                  value={playerSearch}
                  onChange={(event) => setPlayerSearch(event.target.value)}
                  placeholder="Search username..."
                  className="flex-1 min-w-0 rounded-lg bg-[#190f2b] border border-purple-500/25 px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                />

                <Button type="submit" size="sm">
                  <Search size={14} />
                </Button>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <h4 className="text-[10px] font-bold text-cyan-300 uppercase">
                    Search Results
                  </h4>

                  <div className="max-h-[150px] overflow-y-auto space-y-2 pr-1">
                    {searchResults.length > 0 ? (
                      searchResults.map(renderPlayer)
                    ) : (
                      <p className="text-[10px] text-purple-200/50">
                        No players found.
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-[10px] font-bold text-pink-400 uppercase">
                    Friends ({friends.length})
                  </h4>

                  <div className="max-h-[150px] overflow-y-auto space-y-2 pr-1">
                    {friends.length > 0 ? (
                      friends.map(renderPlayer)
                    ) : (
                      <p className="text-[10px] text-purple-200/50">
                        No friends available.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* COUNTDOWN */}
      {gameState === 'starting' && (
        <div className="flex-1 flex flex-col items-center justify-center bg-[#10091f]">
          <p className="text-xs font-mono text-pink-400 uppercase tracking-widest">
            {isSpectator ? 'Watching Challenge Start' : 'Challenge Starting'}
          </p>

          <div className="text-8xl font-black text-pink-100 animate-pulse mt-4 drop-shadow-[0_0_25px_rgba(255,45,149,0.5)]">
            {startCountdown}
          </div>
        </div>
      )}

      {/* PLAYING */}
      {gameState === 'playing' && (
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-2 p-3 relative">
          <div className="flex items-center gap-2 text-pink-400 font-mono text-sm shrink-0">
            <Clock size={15} />
            00:{String(timer).padStart(2, '0')}

            {isSpectator && (
              <span className="ml-2 flex items-center gap-1 text-[10px] text-cyan-300">
                <Eye size={12} />
                LIVE SPECTATING
              </span>
            )}
          </div>

          {isSpectator ? (
            <div className="relative flex-1 min-h-0 w-full max-w-[760px] bg-[#10091f] border border-pink-500/25 rounded-xl overflow-hidden flex items-center justify-center shadow-[0_0_20px_rgba(255,45,149,0.06)]">
              <div className="absolute inset-0 opacity-20 bg-[linear-gradient(rgba(255,45,149,0.3)_1px,transparent_1px),linear-gradient(90deg,rgba(32,221,245,0.25)_1px,transparent_1px)] bg-[size:32px_32px]" />

              <svg
                viewBox="0 0 400 400"
                className="relative w-full h-full"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M75 220 L145 95 L260 135 L320 265 L205 320 Z"
                  fill="none"
                  stroke="#ff2d95"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M145 95 L205 320 M75 220 L260 135 M260 135 L205 320"
                  fill="none"
                  stroke="#20ddf5"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <circle cx="75" cy="220" r="9" fill="#ff2d95" />
                <circle cx="145" cy="95" r="9" fill="#ff2d95" />
                <circle cx="260" cy="135" r="9" fill="#20ddf5" />
                <circle cx="320" cy="265" r="9" fill="#ff2d95" />
                <circle cx="205" cy="320" r="9" fill="#20ddf5" />
              </svg>

              <div className="absolute bottom-3 left-3 rounded-lg bg-[#10091f]/90 border border-pink-500/25 px-3 py-2">
                <p className="text-[9px] text-purple-200/50 uppercase tracking-wider">
                  Live match preview
                </p>
                <p className="text-xs font-bold text-pink-400">
                  {room.host}'s challenge
                </p>
              </div>
            </div>
          ) : (
            <div className="relative flex-1 min-h-0 w-full max-w-[760px] bg-[#10091f] border border-pink-500/25 rounded-xl overflow-hidden shadow-[0_0_20px_rgba(255,45,149,0.06)]">
              <canvas
                ref={canvasRef}
                width={1000}
                height={1000}
                className="w-full h-full cursor-crosshair touch-none"
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
              />
            </div>
          )}

          {!isSpectator ? (
            <div className="flex items-center justify-center gap-2 shrink-0 flex-wrap">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setDrawingTool('pen')}
                className="h-9 px-3 text-slate-300"
                title="Pen"
              >
                <Pencil size={15} />
                Pen
              </Button>

              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setDrawingTool('eraser')}
                className="h-9 px-3 text-slate-300"
                title="Erase"
              >
                <Eraser size={15} />
                Erase
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={clearCanvas}
                className="h-9 px-3 text-slate-300 hover:text-red-400"
                title="Clear canvas"
              >
                <Trash2 size={15} />
                Clear
              </Button>

              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setTimer(0)}
                className="h-9 px-3"
                title="Submit challenge"
              >
                <Send size={15} />
                Submit
              </Button>
            </div>
          ) : (
            <p className="text-[10px] text-purple-200/50">
              You are watching this challenge. Player controls are disabled.
            </p>
          )}
        </div>
      )}

      {/* RESULTS */}
      {gameState === 'results' && (
        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center p-4">
          <h2 className="text-xl md:text-2xl font-black text-pink-400 uppercase tracking-widest text-center">
            Challenge Complete
          </h2>

          <p className="text-xs text-purple-200/50 mt-2">
            {isSpectator
              ? 'This match has finished.'
              : 'Your challenge results'}
          </p>

          <div className="w-full max-w-sm mt-5 space-y-3">
            {occupiedPilots.map((pilot, index) => (
              <div
                key={pilot.id}
                className="flex items-center justify-between border-b border-purple-500/20 pb-3"
              >
                <span className="text-sm text-slate-200">
                  {pilot.name.replace(' (You)', '')}
                </span>

                <span className="text-sm font-mono text-pink-400">
                  {index === 0 ? '98% Match' : '85% Match'}
                </span>
              </div>
            ))}
          </div>

          {!isSpectator && (
            <Button
              variant="primary"
              size="lg"
              className="mt-6"
              onClick={resetMatch}
            >
              Return to Lobby
            </Button>
          )}

          {isSpectator && (
            <Button
              variant="secondary"
              size="lg"
              className="mt-6"
              onClick={onLeaveRoom}
            >
              Leave Spectating
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

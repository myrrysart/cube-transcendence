import { useState, useEffect, useRef, MouseEvent, FormEvent } from 'react';
import { Button } from '../components/ui/Button';
import { Avatar } from '../components/ui/Avatar';
import GlobalChat from '../features/GlobalChat';
import {
  UserPlus,
  X,
  Send,
  Users,
  Check,
  Search,
  Eye,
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

export interface SpectatorRoom {
  id: number;
  host: string;
  members: string[];
  players: number;
  mode: string;
}

interface GameArenaProps {
  onNavigateProfile?: (userId: string) => void;
  currentUserId: string;
  currentUserName: string;
  mode: 'solo' | 'multiplayer';
  friendStatuses: Record<string, 'pending' | 'friends'>;
  spectatorRoom?: SpectatorRoom | null;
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

export default function GameArena({
  onNavigateProfile,
  currentUserId,
  currentUserName,
  mode,
  friendStatuses,
  spectatorRoom = null,
}: GameArenaProps) {
  const [gameState, setGameState] = useState<
    'waiting' | 'starting' | 'playing' | 'results'
  >('waiting');

  const [pilots, setPilots] = useState<(Pilot | null)[]>([
    {
      id: currentUserId,
      name: `${currentUserName} (You)`,
      isReady: false,
    },
    null,
    null,
    null,
  ]);

  const [pendingInvites, setPendingInvites] = useState<string[]>([]);
  const [declinedInvites, setDeclinedInvites] = useState<string[]>([]);
  const [showPlayerList, setShowPlayerList] = useState(false);
  const [playerSearch, setPlayerSearch] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [startCountdown, setStartCountdown] = useState(3);
  const [timer, setTimer] = useState(30);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);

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

  const isPilotSelected = (pilotId: string) =>
    pilots.some((pilot) => pilot?.id === pilotId);

  const sendInvite = (pilot: AvailablePilot) => {
    if (pilot.status === 'In Match') return;
    if (isPilotSelected(pilot.id)) return;
    if (pendingInvites.includes(pilot.id)) return;
    if (occupiedPilots.length >= 4) return;

    // Invitations are not limited by the number of empty slots.
    // The arena itself still accepts a maximum of four players.
    setPendingInvites((previous) => [...previous, pilot.id]);
  };

  useEffect(() => {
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
  }, []);

  const removePilot = (slotIndex: number) => {
    if (slotIndex === 0 || gameState !== 'waiting') return;

    const updated = [...pilots];
    updated[slotIndex] = null;
    setPilots(updated);
  };

  const toggleReady = () => {
    const updated = pilots.map((pilot, index) =>
      index === 0 && pilot
        ? { ...pilot, isReady: !pilot.isReady }
        : pilot
    );

    setPilots(updated);

    const occupied = updated.filter(
      (pilot): pilot is Pilot => pilot !== null
    );

    if (occupied.length > 1 && occupied.every((pilot) => pilot.isReady)) {
      setStartCountdown(3);
      setGameState('starting');
    }
  };

  const startSolo = () => {
    setPilots((previous) =>
      previous.map((pilot, index) =>
        index === 0 && pilot
          ? { ...pilot, isReady: true }
          : pilot
      )
    );

    setStartCountdown(3);
    setTimer(30);
    setGameState('starting');
  };

  useEffect(() => {
    if (gameState === 'starting' && startCountdown > 0) {
      const countdown = setTimeout(
        () => setStartCountdown(startCountdown - 1),
        1000
      );

      return () => clearTimeout(countdown);
    }

    if (gameState === 'starting' && startCountdown === 0) {
      setGameState('playing');
    }
  }, [startCountdown, gameState]);

  useEffect(() => {
    if (gameState === 'playing' && timer > 0) {
      const countdown = setTimeout(() => setTimer(timer - 1), 1000);
      return () => clearTimeout(countdown);
    }

    if (timer === 0 && gameState === 'playing') {
      setGameState('results');
    }
  }, [timer, gameState]);

  const startDrawing = (e: MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    ctx.beginPath();
    ctx.moveTo(
      (e.clientX - rect.left) * scaleX,
      (e.clientY - rect.top) * scaleY
    );

    setIsDrawing(true);
  };

  const draw = (e: MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    ctx.lineTo(
      (e.clientX - rect.left) * scaleX,
      (e.clientY - rect.top) * scaleY
    );

    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.stroke();
  };

  const stopDrawing = () => setIsDrawing(false);

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const resetMatch = () => {
    setGameState('waiting');
    setStartCountdown(3);
    setTimer(30);
    setShowPlayerList(false);
    setPendingInvites([]);
    setDeclinedInvites([]);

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
        className="flex items-center justify-between gap-3 rounded-lg bg-slate-950/70 border border-slate-800 p-2"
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

            <p className={`text-[9px] font-mono uppercase ${
              alreadySelected
                ? 'text-emerald-400'
                : alreadyPending
                  ? 'text-yellow-400'
                  : isBusy
                    ? 'text-yellow-400'
                    : 'text-emerald-400'
            }`}>
              {alreadySelected
                ? 'Accepted · In Arena'
                : alreadyPending
                  ? 'Invitation Pending'
                  : pilot.status}
            </p>
          </div>
        </div>

        <Button
          size="sm"
          variant={
            alreadySelected || alreadyPending ? 'secondary' : 'primary'
          }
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
    <div className="flex flex-col lg:flex-row items-stretch gap-6 min-h-[85vh] w-full">

      {/* GAME AREA */}
      <div
        className={`min-h-[85vh] border border-slate-800 rounded-xl bg-slate-900/50 flex flex-col items-center justify-center relative overflow-hidden shadow-2xl ${
          mode === 'solo'
            ? 'w-full max-w-5xl mx-auto'
            : 'w-full lg:w-3/4'
        }`}
      >

        {/* SPECTATOR MODE */}
        {spectatorRoom ? (
          <div className="w-full h-full min-h-[85vh] flex flex-col items-center justify-center p-6 bg-slate-950/90">
            <div className="flex items-center gap-2 text-cyan-400 text-xs font-mono uppercase tracking-widest">
              <Eye size={16} />
              Spectator Mode
            </div>

            <h2 className="text-3xl font-black text-white mt-4">
              ROOM_{String(spectatorRoom.id).padStart(2, '0')}
            </h2>

            <p className="text-sm text-slate-400 mt-2">
              You are watching this room. You cannot join or control the match.
            </p>

            <div className="w-full max-w-2xl mt-8 rounded-xl border border-cyan-500/30 bg-slate-900/70 p-5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
                <h3 className="text-sm font-bold text-white">
                  Match Lobby
                </h3>

                <span className="flex items-center gap-2 text-[10px] text-cyan-400 font-mono uppercase">
                  <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
                  Spectating
                </span>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Host</span>
                  <span className="text-slate-200">{spectatorRoom.host}</span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Game mode</span>
                  <span className="text-slate-200">{spectatorRoom.mode}</span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Players</span>
                  <span className="text-slate-200">
                    {spectatorRoom.players}/4
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 mt-5">
                {spectatorRoom.members.map((member, index) => (
                  <div
                    key={`${member}-${index}`}
                    className="flex items-center gap-3 rounded-lg bg-slate-950/70 border border-slate-800 p-3"
                  >
                    <Avatar
                      fallback={member.substring(0, 2).toUpperCase()}
                      size="sm"
                    />

                    <span className="text-xs text-slate-200">{member}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-8 w-full max-w-2xl aspect-video rounded-xl border border-slate-700 bg-slate-950 flex flex-col items-center justify-center text-center p-6">
              <Eye size={34} className="text-cyan-400 mb-3" />
              <p className="text-sm font-bold text-white">
                Live match view
              </p>
              <p className="text-xs text-slate-500 mt-2 max-w-md">
                The live game display will appear here when match state and
                drawing updates are connected to the backend.
              </p>
            </div>
          </div>
        ) : (
          <>
            {(gameState === 'playing' || gameState === 'results') && (
              <div className="absolute top-6 text-6xl font-black font-mono text-emerald-400 z-20">
                00:{timer < 10 ? `0${timer}` : timer}
              </div>
            )}

            <div className="w-full max-w-3xl aspect-square bg-slate-950 border-2 border-slate-700 rounded-xl flex items-center justify-center relative shadow-[0_0_40px_rgba(0,0,0,0.6)] overflow-hidden">

              {/* SOLO WAITING ROOM */}
              {gameState === 'waiting' && mode === 'solo' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 z-10 bg-slate-950/90">
                  <p className="text-[10px] font-mono tracking-[0.3em] text-emerald-500 uppercase">
                    Solo Challenge
                  </p>

                  <h2 className="text-2xl md:text-3xl font-black text-white uppercase tracking-widest mt-3 text-center">
                    Ready to practice?
                  </h2>

                  <p className="text-xs text-slate-500 mt-3 text-center">
                    You are playing on your own.
                  </p>

                  <Button
                    size="lg"
                    variant="primary"
                    onClick={startSolo}
                    className="mt-10 w-40 h-16 justify-center text-lg font-black tracking-[0.3em]"
                  >
                    READY
                  </Button>

                  <p className="text-[10px] text-slate-600 font-mono uppercase tracking-wider mt-6">
                    Solo mode · One player
                  </p>
                </div>
              )}

              {/* MULTIPLAYER WAITING ROOM */}
              {gameState === 'waiting' && mode === 'multiplayer' && (
                <div className="flex flex-col items-center w-full h-full p-5 md:p-8 z-10 bg-slate-950/90 space-y-5 overflow-y-auto">
                  <div className="text-center">
                    <p className="text-[10px] font-mono tracking-[0.3em] text-emerald-500 uppercase">
                      Multiplayer Arena
                    </p>

                    <h2 className="text-xl md:text-2xl font-black text-white uppercase tracking-widest mt-2">
                      Assemble your team
                    </h2>

                    <p className="text-xs text-slate-500 mt-2">
                      Invite as many online players as you want. The Arena
                      supports four players maximum.
                    </p>
                  </div>

                  {/* PLAYER SLOTS */}
                  <div className="grid grid-cols-2 gap-3 md:gap-5 w-full max-w-xl">
                    {pilots.map((pilot, index) => (
                      <div
                        key={index}
                        className={`relative min-h-[145px] p-3 md:p-4 rounded-xl border-2 flex flex-col items-center justify-center gap-3 ${
                          pilot
                            ? pilot.isReady
                              ? 'border-emerald-500 bg-emerald-900/20'
                              : 'border-slate-700 bg-slate-900/60'
                            : 'border-dashed border-slate-700 bg-slate-900/30'
                        }`}
                      >
                        {pilot ? (
                          <>
                            {index > 0 && (
                              <button
                                type="button"
                                onClick={() => removePilot(index)}
                                className="absolute top-2 right-2 text-slate-500 hover:text-red-400"
                                aria-label={`Remove ${pilot.name}`}
                              >
                                <X size={15} />
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => onNavigateProfile?.(pilot.id)}
                              className="flex flex-col items-center gap-2 group"
                            >
                              <Avatar
                                fallback={pilot.name.substring(0, 2).toUpperCase()}
                                size="md"
                              />

                              <span className="font-mono text-xs md:text-sm text-slate-200 group-hover:text-emerald-400">
                                {pilot.name}
                              </span>
                            </button>

                            {index === 0 ? (
                              <Button
                                size="sm"
                                variant={pilot.isReady ? 'primary' : 'secondary'}
                                onClick={toggleReady}
                                className="w-full justify-center text-[10px] tracking-widest"
                              >
                                {pilot.isReady ? 'READY ✓' : 'READY'}
                              </Button>
                            ) : (
                              <span className={`text-[10px] font-mono tracking-widest ${
                                pilot.isReady
                                  ? 'text-emerald-400'
                                  : 'text-yellow-400'
                              }`}>
                                {pilot.isReady ? 'READY' : 'NOT READY'}
                              </span>
                            )}
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setShowPlayerList(true)}
                            className="flex flex-col items-center justify-center gap-3 w-full h-full min-h-[110px] text-slate-500 hover:text-cyan-400"
                          >
                            <div className="h-11 w-11 rounded-full border border-dashed border-slate-600 flex items-center justify-center">
                              <UserPlus size={21} />
                            </div>

                            <span className="text-xs font-bold tracking-widest uppercase">
                              Invite Player
                            </span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-col items-center gap-2 text-[10px] font-mono text-slate-500 uppercase tracking-widest">
                    <div className="flex items-center gap-2">
                      <Users size={13} />
                      {occupiedPilots.length}/4 players in Arena
                    </div>

                    {pendingInvites.length > 0 && (
                      <span className="text-yellow-400">
                        {pendingInvites.length} invitation(s) pending
                      </span>
                    )}
                  </div>

                  {/* PLAYER SEARCH AND FRIENDS */}
                  {showPlayerList && (
                    <div className="w-full max-w-3xl rounded-xl border border-cyan-500/30 bg-slate-900 p-4 space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-sm font-bold text-white">
                            Invite Players
                          </h3>
                          <p className="text-[10px] text-slate-500 mt-1">
                            Pending invitations do not reserve player slots.
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => setShowPlayerList(false)}
                          className="text-slate-500 hover:text-white"
                          aria-label="Close player list"
                        >
                          <X size={18} />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* SEARCH PLAYERS */}
                        <div className="space-y-3 min-w-0">
                          <h4 className="text-xs font-bold text-cyan-400 uppercase tracking-wider">
                            Search Players
                          </h4>

                          <form
                            onSubmit={(e: FormEvent) => {
                              e.preventDefault();
                              setSearchQuery(playerSearch);
                            }}
                            className="flex gap-2"
                          >
                            <input
                              type="text"
                              value={playerSearch}
                              onChange={(e) => setPlayerSearch(e.target.value)}
                              placeholder="Search username..."
                              className="w-full min-w-0 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
                            />

                            <Button type="submit" size="sm" variant="primary">
                              <Search size={14} />
                            </Button>
                          </form>

                          <div className="max-h-[230px] overflow-y-auto pr-1 space-y-2">
                            {searchResults.length > 0 ? (
                              searchResults.map(renderPlayer)
                            ) : (
                              <p className="text-xs text-slate-500 py-4 text-center">
                                No players found.
                              </p>
                            )}
                          </div>
                        </div>

                        {/* AVAILABLE FRIENDS */}
                        <div className="space-y-3 min-w-0">
                          <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                            Available Friends ({friends.length})
                          </h4>

                          <div className="max-h-[230px] overflow-y-auto pr-1 space-y-2">
                            {friends.length > 0 ? (
                              friends.map(renderPlayer)
                            ) : (
                              <p className="text-xs text-slate-500 py-4 text-center">
                                No friends added yet.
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
                <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center z-30 backdrop-blur-md">
                  <span className="text-sm font-mono text-emerald-500 mb-4 tracking-widest uppercase">
                    Grid Initializing
                  </span>

                  <div className="text-9xl font-black text-white animate-ping">
                    {startCountdown}
                  </div>
                </div>
              )}

              {/* DRAWING CANVAS */}
              {(gameState === 'playing' || gameState === 'starting') && (
                <canvas
                  ref={canvasRef}
                  width={1000}
                  height={1000}
                  className={`w-full h-full cursor-crosshair touch-none ${
                    gameState === 'starting' ? 'opacity-20' : 'opacity-100'
                  }`}
                  onMouseDown={startDrawing}
                  onMouseMove={draw}
                  onMouseUp={stopDrawing}
                  onMouseLeave={stopDrawing}
                />
              )}

              {/* RESULTS */}
              {gameState === 'results' && (
                <div className="absolute inset-0 bg-slate-950/95 backdrop-blur-sm flex flex-col items-center justify-center z-50 p-6">
                  <h2 className="text-2xl md:text-4xl font-black text-emerald-400 mb-8 uppercase tracking-widest text-center">
                    Projection Analysis
                  </h2>

                  <div className="space-y-4 text-center font-mono w-full max-w-md">
                    {occupiedPilots.map((pilot, index) => (
                      <div
                        key={pilot.id}
                        className={`flex justify-between gap-4 border-b border-slate-800 pb-3 ${
                          index === 0
                            ? 'text-emerald-400 font-bold text-lg'
                            : 'text-slate-400 text-sm'
                        }`}
                      >
                        <span>{pilot.name.replace(' (You)', '')}</span>
                        <span>{index === 0 ? '98% Match' : '85% Match'}</span>
                      </div>
                    ))}
                  </div>

                  <Button
                    variant="secondary"
                    size="lg"
                    className="mt-10"
                    onClick={resetMatch}
                  >
                    Return to Lobby
                  </Button>
                </div>
              )}
            </div>

            {/* DRAWING TOOLS */}
            {gameState === 'playing' && (
              <div className="absolute bottom-6 flex gap-4 p-4 bg-slate-950 rounded-xl border border-slate-800 shadow-xl z-20">
                <Button variant="secondary" size="sm">Pen</Button>
                <Button variant="secondary" size="sm">Eraser</Button>
                <Button variant="secondary" size="sm" onClick={clearCanvas}>
                  Clear
                </Button>
                <Button variant="primary" size="sm" onClick={() => setTimer(0)}>
                  Submit Grid
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      {/* MATCH CHAT - MULTIPLAYER ONLY, NOT SPECTATORS */}
      {mode === 'multiplayer' && !spectatorRoom && (
        <div className="w-full lg:w-1/4 min-h-[85vh] lg:min-h-0 self-stretch border border-slate-800 rounded-xl bg-slate-900/50 p-5 flex flex-col shadow-xl overflow-hidden">
          <h3 className="font-bold text-emerald-400 mb-4 font-mono text-sm tracking-wider uppercase border-b border-slate-800 pb-2 shrink-0">
            Match Comms
          </h3>

          <div className="flex-1 min-h-0 overflow-hidden">
            <GlobalChat />
          </div>
        </div>
      )}
    </div>
  );
}
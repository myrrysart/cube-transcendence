import { useState } from 'react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Avatar } from '../components/ui/Avatar';
import {
  Send,
  Swords,
  Gamepad2,
  Search,
  X,
  UserCheck,
  Zap,
  Pencil,
  UsersRound,
} from 'lucide-react';
import GlobalChat from '../features/GlobalChat';
import type { SpectatorRoom } from './GameArena';

interface HomeProps {
  onInviteAccepted: () => void;
  onPlaySolo: () => void;
  onPlayMultiple: () => void;
  onNavigateProfile?: (userId: string) => void;
  onSpectateRoom: (room: SpectatorRoom) => void;
  friendStatuses: Record<string, 'pending' | 'friends'>;
  isOnline: boolean;
  onOnlineChange: (online: boolean) => void;
}

interface Pilot {
  id: string;
  name: string;
  status: 'In Lobby' | 'In Match';
}

export default function Home({
  onInviteAccepted,
  onPlaySolo,
  onPlayMultiple,
  onNavigateProfile,
  onSpectateRoom,
  friendStatuses,
  isOnline,
  onOnlineChange,
}: HomeProps) {
  const [invitedPilots, setInvitedPilots] = useState<string[]>([]);
  const [roomSearch, setRoomSearch] = useState('');

  const onlinePilots: Pilot[] = [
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

  const lobbies: SpectatorRoom[] = [
    {
      id: 1,
      host: 'Pilot_89',
      members: ['Anna', 'Wassem'],
      players: 4,
      mode: 'Ranked',
    },
    {
      id: 2,
      host: 'Pilot_178',
      members: ['Alex'],
      players: 1,
      mode: 'Ranked',
    },
    {
      id: 3,
      host: 'Pilot_267',
      members: ['Himel', 'Sarah'],
      players: 2,
      mode: 'Casual',
    },
    {
      id: 4,
      host: 'Pilot_356',
      members: ['Daniel', 'Maya', 'Oliver'],
      players: 3,
      mode: 'Ranked',
    },
    {
      id: 5,
      host: 'Pilot_421',
      members: ['Liam', 'Sophia'],
      players: 2,
      mode: 'Casual',
    },
    {
      id: 6,
      host: 'Pilot_512',
      members: ['Anna'],
      players: 1,
      mode: 'Ranked',
    },
    {
      id: 7,
      host: 'Pilot_623',
      members: ['Wassem', 'Himel', 'Alex'],
      players: 3,
      mode: 'Casual',
    },
    {
      id: 8,
      host: 'Pilot_734',
      members: ['Sarah', 'Daniel'],
      players: 2,
      mode: 'Ranked',
    },
    {
      id: 9,
      host: 'Pilot_845',
      members: ['Maya'],
      players: 1,
      mode: 'Casual',
    },
    {
      id: 10,
      host: 'Pilot_956',
      members: ['Oliver', 'Liam', 'Sophia'],
      players: 3,
      mode: 'Ranked',
    },
  ];

  const searchTerm = roomSearch.toLowerCase().trim();

  const filteredLobbies = lobbies.filter((lobby) => {
    const roomName = `ROOM_${String(lobby.id).padStart(2, '0')}`;

    return (
      roomName.toLowerCase().includes(searchTerm) ||
      lobby.host.toLowerCase().includes(searchTerm) ||
      lobby.members.some((member) =>
        member.toLowerCase().includes(searchTerm)
      )
    );
  });

  const friendsOnline = onlinePilots.filter(
    (pilot) => friendStatuses[pilot.id] === 'friends'
  );

  const handleInvite = (pilotId: string) => {
    if (!invitedPilots.includes(pilotId)) {
      setInvitedPilots((previous) => [...previous, pilotId]);
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto h-full min-h-0 flex flex-col gap-3">

      {/* WELCOME SECTION */}
      <section className="relative shrink-0 overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/40 px-5 py-3 md:px-6">
        <div className="absolute -right-16 -top-24 h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-emerald-400 text-[10px] font-mono uppercase tracking-widest">
              <Gamepad2 size={14} />
              Cube Challenge Multiplayer
            </div>

            <h1 className="text-xl md:text-2xl font-black text-white tracking-tight">
              Ready to challenge yourself?
            </h1>

            <p className="text-xs text-slate-400 max-w-xl leading-relaxed">
              Study a cube face, draw the missing structure and compete
              against other players. Every player gets the same challenge
              and their own private canvas.
            </p>
          </div>

          {/* ONLINE STATUS */}
          <button
            type="button"
            onClick={() => onOnlineChange(!isOnline)}
            aria-pressed={isOnline}
            className={`shrink-0 flex items-center gap-3 rounded-xl border-2 px-4 py-3 transition-all duration-300 ${
              isOnline
                ? 'border-emerald-400/50 bg-emerald-500/10 hover:bg-emerald-500/20'
                : 'border-slate-700 bg-slate-950/60 hover:border-cyan-400/50 hover:bg-cyan-500/5'
            }`}
          >
            <span
              className={`h-3 w-3 rounded-full ${
                isOnline
                  ? 'bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.9)] animate-pulse'
                  : 'bg-slate-500'
              }`}
            />

            <span className="text-left">
              <span
                className={`block text-sm font-black tracking-widest ${
                  isOnline ? 'text-emerald-400' : 'text-slate-300'
                }`}
              >
                {isOnline ? 'ONLINE' : 'OFFLINE'}
              </span>

              <span className="block text-[10px] text-slate-500 uppercase tracking-wider mt-1">
                {isOnline ? 'Available to play' : 'Currently unavailable'}
              </span>
            </span>

            <Zap
              size={18}
              className={isOnline ? 'text-emerald-400' : 'text-slate-500'}
            />
          </button>
        </div>
      </section>

      {/* PLAY OPTIONS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 shrink-0">

        {/* PLAY SOLO */}
        <button
          type="button"
          onClick={onPlaySolo}
          className="group relative overflow-hidden min-h-[115px] rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/70 via-slate-900 to-slate-950 p-4 text-left transition-all duration-300 hover:border-emerald-400/70 hover:shadow-[0_0_30px_rgba(16,185,129,0.12)] hover:-translate-y-1"
        >
          <div className="absolute -right-8 -top-10 h-48 w-48 rounded-full bg-emerald-500/10 blur-3xl transition-all group-hover:bg-emerald-500/20" />

          <div className="relative z-10 flex items-start justify-between">
            <div className="h-10 w-10 rounded-xl bg-emerald-500/15 border border-emerald-400/20 flex items-center justify-center text-emerald-400">
              <Pencil size={21} />
            </div>

            <span className="text-[9px] font-mono tracking-widest text-emerald-500/70">
              SOLO_MODE
            </span>
          </div>

          <div className="relative z-10 mt-2">
            <h2 className="text-lg font-black text-white group-hover:text-emerald-300 transition-colors">
              Play Solo
            </h2>

            <p className="text-xs text-slate-400 mt-1">
              Practice your drawing skills and beat your previous results.
            </p>
          </div>
        </button>

        {/* PLAYER MULTIPLAYER */}
        <button
          type="button"
          onClick={onPlayMultiple}
          className="group relative overflow-hidden min-h-[115px] rounded-2xl border border-cyan-500/30 bg-gradient-to-br from-cyan-950/70 via-slate-900 to-slate-950 p-4 text-left transition-all duration-300 hover:border-cyan-400/70 hover:shadow-[0_0_30px_rgba(6,182,212,0.12)] hover:-translate-y-1"
        >
          <div className="absolute -right-8 -top-10 h-48 w-48 rounded-full bg-cyan-500/10 blur-3xl transition-all group-hover:bg-cyan-500/20" />

          <div className="relative z-10 flex items-start justify-between">
            <div className="h-10 w-10 rounded-xl bg-cyan-500/15 border border-cyan-400/20 flex items-center justify-center text-cyan-400">
              <UsersRound size={21} />
            </div>

            <span className="text-[9px] font-mono tracking-widest text-cyan-500/70">
              MULTIPLAYER_MODE
            </span>
          </div>

          <div className="relative z-10 mt-2">
            <h2 className="text-lg font-black text-white group-hover:text-cyan-300 transition-colors">
              Player Multiplayer
            </h2>

            <p className="text-xs text-slate-400 mt-1">
              Enter the Arena, invite players and compete in a four-player match.
            </p>
          </div>
        </button>
      </div>

      {/* MAIN DASHBOARD */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-3 gap-4 overflow-hidden">

        {/* LEFT: ROOMS, FRIENDS AND ACTIVE PLAYERS */}
        <div className="lg:col-span-2 min-h-0 flex flex-col gap-3">

          {/* MULTIPLAYER ROOMS */}
          <div className="flex-1 min-h-0 flex flex-col gap-3">
            <div className="shrink-0">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Swords size={19} className="text-emerald-400" />
                Multiplayer Rooms
              </h2>

              <p className="text-xs text-slate-500 mt-1">
                Find a room and compete with up to four players.
              </p>
            </div>

            {/* ROOM SEARCH */}
            <div className="relative shrink-0">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
              />

              <input
                type="text"
                value={roomSearch}
                onChange={(e) => setRoomSearch(e.target.value)}
                placeholder="Search by room name or username..."
                className="w-full h-10 pl-10 pr-10 rounded-lg bg-slate-900 border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
              />

              {roomSearch && (
                <button
                  type="button"
                  onClick={() => setRoomSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                  aria-label="Clear search"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            {/* SCROLLABLE ROOMS */}
            <div className="h-[430px] shrink-0 overflow-y-auto overflow-x-hidden pr-2 overscroll-contain">
              {filteredLobbies.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {filteredLobbies.map((lobby) => {
                    const isFull = lobby.players >= 4;

                    return (
                      <Card
                        key={lobby.id}
                        className="bg-slate-900/70 border-slate-800 p-3 space-y-2 hover:border-emerald-500/40 transition-all"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-bold text-white">
                            ROOM_{String(lobby.id).padStart(2, '0')}
                          </h3>

                          <Badge variant={isFull ? 'warning' : 'success'}>
                            {isFull ? 'Full' : 'Open'}
                          </Badge>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-500">Host</span>
                            <span className="text-slate-200 font-mono">
                              {lobby.host}
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-500">Mode</span>
                            <span className="text-slate-200">
                              {lobby.mode}
                            </span>
                          </div>

                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-[11px] text-slate-500">
                                Players
                              </span>
                              <span className="text-[11px] font-mono text-slate-300">
                                {lobby.players}/4
                              </span>
                            </div>

                            <div className="flex gap-1">
                              {[1, 2, 3, 4].map((slot) => (
                                <div
                                  key={slot}
                                  className={`h-1 flex-1 rounded-full ${
                                    slot <= lobby.players
                                      ? 'bg-emerald-400'
                                      : 'bg-slate-700'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                          <span className="text-[9px] text-slate-500">
                            {isFull ? 'In progress' : 'Waiting for players'}
                          </span>

                          <Button
                            size="sm"
                            variant={isFull ? 'secondary' : 'primary'}
                            onClick={() => {
                              if (isFull) {
                                onSpectateRoom(lobby);
                              } else {
                                onInviteAccepted();
                              }
                            }}
                            className="h-7 px-2 text-[10px]"
                          >
                            {isFull ? 'Spectate' : 'Join'}
                          </Button>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center border border-dashed border-slate-800 rounded-xl">
                  <Search size={24} className="text-slate-600 mb-3" />

                  <p className="text-sm font-semibold text-slate-300">
                    No rooms found
                  </p>

                  <p className="text-xs text-slate-500 mt-1">
                    Try another room name or username.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* FRIENDS AND ACTIVE PLAYERS */}
          <div className="grid grid-cols-2 gap-3 shrink-0">

            {/* FRIENDS ONLINE: MAXIMUM 5 */}
            <Card className="bg-slate-900/70 border-slate-800 p-3 min-w-0">
              <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2 mb-3">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <UserCheck size={14} className="text-emerald-400" />
                  Friends Online
                </h3>

                <Badge variant="success">
                  {friendsOnline.length}
                </Badge>
              </div>

              {friendsOnline.length > 0 ? (
                <div className="h-[130px] overflow-y-auto overflow-x-hidden pr-1 overscroll-contain">
                  <div className="space-y-3">
                    {friendsOnline.slice(0, 5).map((friend) => (
                      <button
                        key={friend.id}
                        type="button"
                        onClick={() => onNavigateProfile?.(friend.id)}
                        className="w-full flex items-center justify-between gap-2 text-left group"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Avatar
                            fallback={friend.name.substring(0, 2).toUpperCase()}
                            size="sm"
                          />

                          <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-200 group-hover:text-emerald-400 truncate">
                              {friend.name}
                            </p>

                            <p className={`text-[9px] font-mono uppercase ${
                              friend.status === 'In Match'
                                ? 'text-yellow-400'
                                : 'text-emerald-400'
                            }`}>
                              {friend.status}
                            </p>
                          </div>
                        </div>

                        <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500 text-center py-3">
                  None of your friends are online right now.
                </p>
              )}
            </Card>

            {/* ACTIVE PLAYERS: MAXIMUM 6 */}
            <Card className="bg-slate-900/70 border-slate-800 p-3 min-w-0">
              <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2 mb-3">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                  Active Players
                </h3>

                <Badge variant="success">
                  {onlinePilots.length}
                </Badge>
              </div>

              <div className="h-[155px] overflow-y-auto overflow-x-hidden pr-1 overscroll-contain">
                <div className="space-y-3">
                  {onlinePilots.slice(0, 6).map((pilot) => {
                    const hasBeenInvited = invitedPilots.includes(pilot.id);
                    const isBusy = pilot.status === 'In Match';

                    return (
                      <div
                        key={pilot.id}
                        className="flex items-center justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => onNavigateProfile?.(pilot.id)}
                          className="flex items-center gap-2 min-w-0 text-left group"
                        >
                          <Avatar
                            fallback={pilot.name.substring(0, 2).toUpperCase()}
                            size="sm"
                          />

                          <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-200 group-hover:text-emerald-400 truncate">
                              {pilot.name}
                            </p>

                            <p className={`text-[9px] font-mono uppercase ${
                              isBusy ? 'text-yellow-400' : 'text-emerald-400'
                            }`}>
                              {pilot.status}
                            </p>
                          </div>
                        </button>

                        <Button
                          size="sm"
                          variant={hasBeenInvited ? 'secondary' : 'primary'}
                          onClick={() => handleInvite(pilot.id)}
                          disabled={hasBeenInvited || isBusy}
                          className="h-7 px-2 text-[10px] shrink-0"
                        >
                          {hasBeenInvited ? 'Sent' : <Send size={12} />}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </Card>
          </div>
        </div>

        {/* RIGHT: GLOBAL CHAT - SAME HEIGHT AS LEFT DASHBOARD */}
        <aside className="min-h-0 h-full flex flex-col">
          <Card className="bg-slate-900/70 border-slate-800 p-4 flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3 shrink-0">
              <h3 className="text-xs font-bold text-white uppercase tracking-widest">
                Global Chat
              </h3>

              <span className="flex items-center gap-1.5 text-[9px] text-emerald-400 font-mono">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                LIVE
              </span>
            </div>

            <div className="flex-1 min-h-0 overflow-hidden">
              <GlobalChat />
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
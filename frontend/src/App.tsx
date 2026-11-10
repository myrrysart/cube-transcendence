import { useEffect, useState } from 'react';
import { Avatar } from './components/ui/Avatar';
import { Tooltip } from './components/ui/Tooltip';
import {
  Box,
  Play,
  Users,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import Home from './pages/Home';
import GameArena from './pages/GameArena';
import LoginScreen from './pages/LoginScreen';
import Profile from './pages/Profile';
import type { SpectatorRoom } from './pages/GameArena';

type Page = 'home' | 'play' | 'profile';
type GameMode = 'solo' | 'multiplayer';

interface NavigationState {
  appNavigation: true;
  page: Page;
  profileId: string | null;
  gameMode: GameMode;
  spectatorRoom: SpectatorRoom | null;
}

export default function App() {
  const [currentUser, setCurrentUser] = useState<{
    id: string;
    name: string;
    isGuest: boolean;
  } | null>(null);

  const [activeTab, setActiveTab] = useState<Page>('home');
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(false);
  const [gameMode, setGameMode] = useState<GameMode>('multiplayer');
  const [spectatorRoom, setSpectatorRoom] =
    useState<SpectatorRoom | null>(null);

  const [friendStatuses, setFriendStatuses] = useState<
    Record<string, 'pending' | 'friends'>
  >({
    '2': 'friends',
    '3': 'friends',
    '4': 'friends',
  });

  useEffect(() => {
    if (!currentUser) return;

    const initialState: NavigationState = {
      appNavigation: true,
      page: 'home',
      profileId: null,
      gameMode: 'multiplayer',
      spectatorRoom: null,
    };

    window.history.replaceState(initialState, '', '#home');

    const handlePopState = (event: PopStateEvent) => {
      const navigation = event.state as NavigationState | null;

      if (!navigation?.appNavigation) return;

      setActiveTab(navigation.page);
      setSelectedProfileId(navigation.profileId);
      setGameMode(navigation.gameMode || 'multiplayer');
      setSpectatorRoom(navigation.spectatorRoom || null);
    };

    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [currentUser]);

  const navigate = (
    page: Page,
    profileId: string | null = null,
    mode?: GameMode,
    room: SpectatorRoom | null = null
  ) => {
    const nextMode =
      page === 'play' ? mode || 'multiplayer' : gameMode;

    const navigation: NavigationState = {
      appNavigation: true,
      page,
      profileId,
      gameMode: nextMode,
      spectatorRoom: room,
    };

    const hash = room
      ? `#play/spectate/${room.id}`
      : `#${page}${profileId ? `/${profileId}` : ''}`;

    window.history.pushState(navigation, '', hash);

    setActiveTab(page);
    setSelectedProfileId(profileId);
    setGameMode(nextMode);
    setSpectatorRoom(room);
  };

  const handleOwnProfile = () => {
    if (!currentUser) return;

    navigate('profile', currentUser.id);
  };

  const handlePlayerProfile = (userId: string) => {
    navigate('profile', userId);
  };

  const handleAddFriend = (userId: string) => {
    setFriendStatuses((previous) => ({
      ...previous,
      [userId]: 'pending',
    }));
  };

  const handlePlaySolo = () => {
    navigate('play', null, 'solo');
  };

  const handlePlayMultiple = () => {
    navigate('play', null, 'multiplayer');
  };

  const handleArenaNavigation = () => {
    navigate('play', null, 'multiplayer');
  };

  const handleSpectateRoom = (room: SpectatorRoom) => {
    navigate('play', null, 'multiplayer', room);
  };

  if (!currentUser) {
    return <LoginScreen onLogin={(user) => setCurrentUser(user)} />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-emerald-500 selection:text-white font-sans relative overflow-hidden">

      {/* BACKGROUND EFFECTS */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-emerald-500/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="absolute top-1/2 -right-40 w-96 h-96 bg-cyan-500/10 rounded-full blur-[120px] pointer-events-none" />

      {/* HEADER */}
      <header className="border-b border-slate-900 bg-slate-950/90 backdrop-blur sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">

          {/* LOGO */}
          <div
            className="flex items-center gap-3 cursor-pointer"
            onClick={() => navigate('home')}
          >
            <div className="h-10 w-10 clip-hexagon bg-gradient-to-br from-emerald-500 via-emerald-500 to-cyan-600 flex items-center justify-center shadow-lg shadow-emerald-500/20 text-slate-950 font-bold">
              <Box size={20} className="text-white" />
            </div>

            <div>
              <span className="font-black tracking-widest text-sm text-white uppercase block">
                Cube.Arena
              </span>

              <span className="text-[9px] text-emerald-400 font-mono tracking-wider">
                SECURE_NODE_V19
              </span>
            </div>
          </div>

          {/* NAVIGATION */}
          <div className="flex items-center gap-3">

            {/* BACK / FORWARD */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => window.history.back()}
                className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:border-emerald-500/50 transition-colors"
                title="Go Back"
                aria-label="Go Back"
              >
                <ChevronLeft size={18} />
              </button>

              <button
                type="button"
                onClick={() => window.history.forward()}
                className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:border-emerald-500/50 transition-colors"
                title="Go Forward"
                aria-label="Go Forward"
              >
                <ChevronRight size={18} />
              </button>
            </div>

            {/* PAGE NAVIGATION */}
            <nav className="flex items-center gap-2 bg-slate-900/80 p-1.5 rounded-xl border border-slate-800/80 shadow-inner">
              <button
                onClick={() => navigate('home')}
                className={`px-5 py-2 rounded-lg text-xs font-bold tracking-wider uppercase transition-all flex items-center gap-2 ${
                  activeTab === 'home'
                    ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Users size={12} />
                Home
              </button>

              <button
                onClick={handleArenaNavigation}
                className={`px-5 py-2 rounded-lg text-xs font-bold tracking-wider uppercase transition-all flex items-center gap-2 ${
                  activeTab === 'play'
                    ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Play size={12} />
                Arena
              </button>
            </nav>
          </div>

          {/* ONLINE STATUS AND PROFILE */}
          <div className="flex items-center gap-4">
            <Tooltip
              text={
                isOnline
                  ? 'You are online and available'
                  : 'You are currently offline'
              }
            >
              <div
                className={`flex items-center gap-2 px-4 py-1.5 rounded-full border text-[10px] font-black tracking-widest font-mono transition-all duration-300 ${
                  isOnline
                    ? 'bg-emerald-500/10 border-emerald-400/40 text-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.12)]'
                    : 'bg-slate-900 border-slate-700 text-slate-500'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    isOnline
                      ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)] animate-pulse'
                      : 'bg-slate-500'
                  }`}
                />

                {isOnline ? 'ONLINE' : 'OFFLINE'}
              </div>
            </Tooltip>

            {/* OWN PROFILE */}
            <button
              type="button"
              onClick={handleOwnProfile}
              className={`rounded-full transition-transform hover:scale-105 cursor-pointer ${
                activeTab === 'profile' &&
                selectedProfileId === currentUser.id
                  ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-slate-950'
                  : ''
              }`}
              title="View My Profile"
              aria-label="View My Profile"
            >
              <Avatar
                fallback={currentUser.name.substring(0, 2).toUpperCase()}
                size="md"
              />
            </button>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 flex flex-col justify-center relative z-10">

        {activeTab === 'home' && (
          <Home
            onInviteAccepted={handlePlayMultiple}
            onPlaySolo={handlePlaySolo}
            onPlayMultiple={handlePlayMultiple}
            onNavigateProfile={handlePlayerProfile}
            onSpectateRoom={handleSpectateRoom}
            friendStatuses={friendStatuses}
            isOnline={isOnline}
            onOnlineChange={setIsOnline}
          />
        )}

        {activeTab === 'play' && (
          <GameArena
            key={`${gameMode}-${spectatorRoom?.id || 'normal'}`}
            mode={gameMode}
            currentUserId={currentUser.id}
            currentUserName={currentUser.name}
            onNavigateProfile={handlePlayerProfile}
            friendStatuses={friendStatuses}
            spectatorRoom={spectatorRoom}
          />
        )}

        {activeTab === 'profile' && (
          <Profile
            key={selectedProfileId || 'own-profile'}
            userId={selectedProfileId}
            currentUserId={currentUser.id}
            currentUserName={currentUser.name}
            friendStatus={
              selectedProfileId
                ? friendStatuses[selectedProfileId]
                : undefined
            }
            onAddFriend={handleAddFriend}
          />
        )}
      </main>

      {/* FOOTER */}
      <footer className="border-t border-slate-900 bg-slate-950 py-4 relative z-10">
        <div className="max-w-6xl mx-auto px-6 flex items-center justify-between text-[11px] font-mono text-slate-500">
          <p>© 2026 CUBE_CHALLENGE // FT_TRANSCENDENCE</p>

          <div className="flex gap-6">
            <a
              href="#privacy"
              className="hover:text-emerald-400 transition-colors"
            >
              PRIVACY_POLICY
            </a>

            <a
              href="#terms"
              className="hover:text-emerald-400 transition-colors"
            >
              TERMS_OF_SERVICE
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
import { useCallback, useEffect, useState } from 'react';
import { Avatar } from './components/ui/Avatar';
import { Tooltip } from './components/ui/Tooltip';
import { Box, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from './services/api';

import Home from './pages/Home';
import LoginScreen from './pages/LoginScreen';
import Profile, { type RetryChallenge } from './pages/Profile';
import GameArena, {
  type SpectatorRoom,
  type GameState,
} from './pages/GameArena';

type Page = 'home' | 'profile' | 'game';

interface CurrentUser {
  id: string;
  name: string;
  isGuest: boolean;
}

interface NavigationState {
  appNavigation: true;
  page: Page;
  profileId: string | null;
}

const initialFriendStatuses: Record<string, 'pending' | 'friends'> = {
  '2': 'friends',
  '3': 'friends',
  '4': 'friends',
};

export default function App() {
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [activeTab, setActiveTab] = useState<Page>('home');
  const [isOnline, setIsOnline] = useState(true);
  const [friendStatuses, setFriendStatuses] = useState(initialFriendStatuses);

  const [retryChallenge, setRetryChallenge] =
    useState<RetryChallenge | null>(null);

  const [soloGameRoom, setSoloGameRoom] =
    useState<SpectatorRoom | null>(null);

  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);

  useEffect(() => {
    const restoreSession = async () => {
      try {
        const user = await api.me();

        setCurrentUser({
          id: user.id,
          name: user.label,
          isGuest: user.isGuest,
        });
      } catch {
        setCurrentUser(null);
      } finally {
        setIsCheckingSession(false);
      }
    };

    restoreSession();
  }, []);

  const updateHistoryButtons = () => {
    setCanGoBack(window.history.state?.appNavigation === true);
    setCanGoForward(false);
  };

  useEffect(() => {
    if (!currentUser) return;

    const initialState: NavigationState = {
      appNavigation: true,
      page: 'home',
      profileId: null,
    };

    window.history.replaceState(initialState, '');
    setActiveTab('home');
    updateHistoryButtons();
  }, [currentUser]);

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const state = event.state as NavigationState | null;

      if (!state?.appNavigation) {
        setActiveTab('home');
      } else {
        setActiveTab(state.page);
      }

      setCanGoBack(window.history.length > 1);
      setCanGoForward(false);
    };

    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const navigate = (
    page: Page,
    profileId: string | null = null
  ) => {
    const navigationState: NavigationState = {
      appNavigation: true,
      page,
      profileId,
    };

    window.history.pushState(navigationState, '');

    setActiveTab(page);
    updateHistoryButtons();
  };

  // Retry a challenge from Challenge History.
  const handleRetryChallenge = (challenge: RetryChallenge) => {
    if (!currentUser) return;

    if (challenge.mode === 'Solo') {
      const newSoloRoom: SpectatorRoom = {
        id: Date.now(),
        host: currentUser.name,
        members: [],
        players: 1,
        mode: 'Solo',
        challenge: challenge.challenge,
        gameState: 'starting',
        timer: 30,
      };

      setRetryChallenge(null);
      setSoloGameRoom(newSoloRoom);
      navigate('game');
      return;
    }

    // Multiplayer retries open the Home lobby.
    setSoloGameRoom(null);
    setRetryChallenge(challenge);
    navigate('home');
  };

  const handleRetryChallengeHandled = useCallback(() => {
    setRetryChallenge(null);
  }, []);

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

  const handleBack = () => {
    if (window.history.length > 1) {
      window.history.back();
    }
  };

  const handleForward = () => {
    window.history.forward();
  };

  const handleDashboard = () => {
    setSoloGameRoom(null);
    setRetryChallenge(null);
    navigate('home');
  };

  const handleLeaveSoloGame = () => {
    setSoloGameRoom(null);
    navigate('home');
  };

  const handleSoloGameStateChange = useCallback(
    (
      _gameState: GameState,
      _timer: number,
      _players: number
    ) => {
      // GameArena manages the actual Solo game state.
    },
    []
  );

  if (isCheckingSession) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white">
        <div className="h-12 w-12 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mb-4">
          <Box size={26} className="text-emerald-400" />
        </div>

        <p className="text-xs text-emerald-400 font-mono tracking-widest">
          RESTORING SESSION...
        </p>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginScreen
        onLogin={(user: CurrentUser) => setCurrentUser(user)}
      />
    );
  }

  return (
    <div className="h-screen w-full flex flex-col overflow-hidden bg-slate-950 text-white">
      {/* HEADER */}
      <header className="h-16 shrink-0 border-b border-slate-800 bg-slate-950/95">
        <div className="h-full max-w-[1600px] mx-auto px-4 md:px-6 flex items-center justify-between">
          {/* LOGO */}
          <button
            type="button"
            onClick={handleDashboard}
            className="flex items-center gap-3 group"
          >
            <div className="h-9 w-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center group-hover:bg-emerald-500/20 transition-colors">
              <Box size={21} className="text-emerald-400" />
            </div>

            <div className="text-left">
              <h1 className="text-lg font-black tracking-tight text-white">
                Cube<span className="text-emerald-400">.Arena</span>
              </h1>

              <p className="text-[9px] text-slate-500 font-mono uppercase tracking-widest">
                Challenge Platform
              </p>
            </div>
          </button>

          {/* HEADER RIGHT */}
          <div className="flex items-center gap-3 md:gap-5">
            {/* BACK / FORWARD */}
            <div className="hidden sm:flex items-center gap-1">
              <Tooltip text="Go back">
                <button
                  type="button"
                  onClick={handleBack}
                  disabled={!canGoBack}
                  className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ChevronLeft size={18} />
                </button>
              </Tooltip>

              <Tooltip text="Go forward">
                <button
                  type="button"
                  onClick={handleForward}
                  disabled={!canGoForward}
                  className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ChevronRight size={18} />
                </button>
              </Tooltip>
            </div>

            {/* GO ONLINE / GO OFFLINE */}
            <button
              type="button"
              onClick={() => setIsOnline((previous) => !previous)}
              className={`inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold whitespace-nowrap transition-all ${
                isOnline
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  isOnline
                    ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]'
                    : 'bg-slate-500'
                }`}
              />

              {isOnline ? 'Go offline' : 'Go online'}
            </button>

            {/* PROFILE AVATAR */}
            <Tooltip text="My Profile">
              <button
                type="button"
                onClick={handleOwnProfile}
                className={`shrink-0 rounded-full p-0.5 transition-all ${
                  activeTab === 'profile'
                    ? 'ring-2 ring-emerald-400'
                    : 'hover:ring-2 hover:ring-emerald-500/50'
                }`}
              >
                <Avatar
                  fallback={currentUser.name.substring(0, 2).toUpperCase()}
                  size="md"
                />
              </button>
            </Tooltip>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="flex-1 min-h-0 w-full max-w-[1600px] mx-auto px-3 md:px-5 py-3 overflow-hidden">
        {activeTab === 'home' && (
          <Home
            currentUserId={currentUser.id}
            currentUserName={currentUser.name}
            onNavigateProfile={handlePlayerProfile}
            friendStatuses={friendStatuses}
            retryChallenge={retryChallenge}
            onRetryChallengeHandled={handleRetryChallengeHandled}
          />
        )}

        {activeTab === 'profile' && (
          <div className="h-full min-h-0 overflow-y-auto">
            <Profile
              currentUserId={currentUser.id}
              currentUserName={currentUser.name}
              onAddFriend={handleAddFriend}
              onRetryChallenge={handleRetryChallenge}
            />
          </div>
        )}

        {activeTab === 'game' && soloGameRoom && (
          <div className="h-full min-h-0">
            <GameArena
              key={soloGameRoom.id}
              room={soloGameRoom}
              currentUserId={currentUser.id}
              currentUserName={currentUser.name}
              friendStatuses={friendStatuses}
              isSpectator={false}
              startImmediately
              onNavigateProfile={handlePlayerProfile}
              onLeaveRoom={handleLeaveSoloGame}
              onGameStateChange={handleSoloGameStateChange}
            />
          </div>
        )}
      </main>

      {/* FOOTER */}
      <footer className="h-8 shrink-0 border-t border-slate-800/70 flex items-center justify-center px-4">
        <p className="text-[9px] text-slate-600 font-mono tracking-wider">
          CUBE.ARENA © 2026 · BUILT FOR CHALLENGERS
        </p>
      </footer>
    </div>
  );
}

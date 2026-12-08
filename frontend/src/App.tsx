import { useCallback, useEffect, useState } from 'react';
import { Avatar } from './components/ui/Avatar';
import { Tooltip } from './components/ui/Tooltip';
import { Box, ChevronLeft, ChevronRight, LogOut, UserRound } from 'lucide-react';
import { api } from './services/api';
import { ThemeSelector } from './theme/ThemeSelector';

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
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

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

    setIsUserMenuOpen(false);
    navigate('profile', currentUser.id);
  };

  const handleLogout = async () => {
    try {
      await api.logout();
      setIsUserMenuOpen(false);
      setSoloGameRoom(null);
      setRetryChallenge(null);
      setCurrentUser(null);
    } catch (error) {
      console.error('Logout failed:', error);
    }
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
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center">
        <div className="h-12 w-12 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center mb-4">
          <Box size={26} className="text-primary" />
        </div>

        <p className="text-xs text-primary font-mono tracking-widest">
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
    <div className="h-screen w-full flex flex-col overflow-hidden bg-background text-foreground">
      {/* HEADER */}
      <header className="h-16 shrink-0 border-b border-border bg-background">
        <div className="h-full max-w-[1600px] mx-auto px-4 md:px-6 flex items-center justify-between">
          {/* LOGO */}
          <button
            type="button"
            onClick={handleDashboard}
            className="flex items-center gap-3 group"
          >
            <div className="h-9 w-9 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
              <Box size={21} className="text-primary" />
            </div>

            <div className="text-left">
              <h1 className="text-lg font-black tracking-tight text-foreground">
                Cube<span className="text-primary">.Arena</span>
              </h1>

              <p className="text-[9px] text-muted font-mono uppercase tracking-widest">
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
                  className="h-8 w-8 rounded-lg flex items-center justify-center text-muted hover:text-foreground hover:bg-surface-raised disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ChevronLeft size={18} />
                </button>
              </Tooltip>

              <Tooltip text="Go forward">
                <button
                  type="button"
                  onClick={handleForward}
                  disabled={!canGoForward}
                  className="h-8 w-8 rounded-lg flex items-center justify-center text-muted hover:text-foreground hover:bg-surface-raised disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ChevronRight size={18} />
                </button>
              </Tooltip>
            </div>

            <ThemeSelector />

            {/* USER INFO + PROFILE AVATAR */}
            <div className="flex items-center gap-3">
              <div className="hidden sm:block text-right">
                <p className="text-sm font-semibold text-foreground">
                  {currentUser.name}
                </p>
              </div>

              <div className="relative">
                <Tooltip text="Account menu">
                  <button
                    type="button"
                    aria-label="Open account menu"
                    aria-expanded={isUserMenuOpen}
                    onClick={() => setIsUserMenuOpen((open) => !open)}
                    className={`shrink-0 rounded-full p-0.5 transition-all ${
                      activeTab === 'profile'
                        ? 'ring-2 ring-primary'
                        : 'hover:ring-2 hover:ring-primary/50'
                    }`}
                  >
                    <Avatar
                      fallback={currentUser.name.substring(0, 2).toUpperCase()}
                      size="md"
                    />
                  </button>
                </Tooltip>

                {isUserMenuOpen && (
                  <div className="absolute right-0 top-full z-50 mt-2 w-48 rounded-xl border border-border bg-surface p-2 shadow-xl">
                    <button
                      type="button"
                      onClick={handleOwnProfile}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-surface-raised"
                    >
                      <UserRound size={16} />
                      My Profile
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-red-500 hover:bg-red-500/10"
                    >
                      <LogOut size={16} />
                      Log Out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="flex-1 min-h-0 w-full max-w-[1600px] mx-auto px-3 md:px-5 py-3 overflow-hidden">
        {activeTab === 'home' && (
          <Home
            currentUserId={currentUser.id}
            currentUserName={currentUser.name}
            isOnline={isOnline}
            onToggleOnline={() =>
              setIsOnline((previous) => !previous)
            }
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
      <footer className="h-8 shrink-0 border-t border-border flex items-center justify-center px-4">
        <p className="text-[9px] text-muted font-mono tracking-wider">
          CUBE.ARENA © 2026 · BUILT FOR CHALLENGERS
        </p>
      </footer>
    </div>
  );
}

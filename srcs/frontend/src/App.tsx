import { useEffect, useState } from 'react';
import { Box, LogOut, UserRound } from 'lucide-react';
import type { Account, PlayerProfile } from '../../core/protocol';
import { api } from './api';
import { Home } from './Home';
import { LocalTools } from './LocalTools';
import { LoginScreen } from './LoginScreen';
import { ProfilePage } from './ProfilePage';
import { Avatar } from './components/ui/Avatar';
import { Button } from './components/ui/Button';
import { Tooltip } from './components/ui/Tooltip';
import { ThemeSelector } from './theme/ThemeSelector';

export function App() {
  const [account, setAccount] = useState<Account | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>();
  const [checked, setChecked] = useState(false);
  const [view, setView] = useState<'arena' | 'local'>('arena');
  const [profileId, setProfileId] = useState<string | null>(null);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    void api<Account>('/auth/me').then((reply) => {
      if (reply.ok) setAccount(reply.data);
      setChecked(true);
    });
  }, []);

  useEffect(() => {
    if (!account) {
      setAvatarUrl(undefined);
      return;
    }
    const touch = () => { void api('/profile/presence', 'POST'); };
    touch();
    const timer = window.setInterval(touch, 15000);
    void api<PlayerProfile>(`/players/${encodeURIComponent(account.id)}`).then((reply) => {
      if (reply.ok) setAvatarUrl(reply.data.avatarUrl);
    });
    return () => window.clearInterval(timer);
  }, [account?.id]);

  const logout = async () => {
    setMenuOpen(false);
    if (activeRoomId) await api(`/rooms/${encodeURIComponent(activeRoomId)}/leave`, 'POST');
    const reply = await api('/auth/logout', 'POST');
    if (!reply.ok) return;
    localStorage.removeItem('cube-room');
    setAccount(null);
    setProfileId(null);
    setActiveRoomId(null);
    setView('arena');
  };

  if (!checked) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center font-mono text-sm text-muted">
        Checking session…
      </div>
    );
  }

  if (!account && view === 'local') {
    return (
      <div className="min-h-screen bg-background text-foreground px-4 py-4">
        <LocalTools onBack={() => setView('arena')} />
      </div>
    );
  }

  if (!account) {
    return (
      <LoginScreen
        onLogin={(signedIn) => {
          setAccount(signedIn);
          setProfileId(null);
          setView('arena');
        }}
        onOpenLocalTools={() => setView('local')}
      />
    );
  }

  return (
    <div className="h-screen bg-background text-foreground flex flex-col overflow-hidden">
      <header className="h-14 shrink-0 border-b border-border bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex h-full w-full max-w-[1600px] items-center justify-between px-3 md:px-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => { setProfileId(null); setView('arena'); }}
              className="flex items-center gap-2.5 text-left"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary via-accent to-secondary p-[1.5px]">
                <div className="flex h-full w-full items-center justify-center rounded-[10px] bg-surface">
                  <Box size={18} className="text-primary" />
                </div>
              </div>
              <span className="font-display text-base font-black tracking-widest uppercase">
                Cube<span className="text-primary">Arena</span>
              </span>
            </button>

            <nav aria-label="Primary views" className="hidden sm:flex items-center gap-1 ml-2">
              <Button
                type="button"
                variant={view === 'arena' && !profileId ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => { setProfileId(null); setView('arena'); }}
              >
                Arena
              </Button>
              <Button
                type="button"
                variant={view === 'local' ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => { setProfileId(null); setView('local'); }}
              >
                Solo &amp; Creator
              </Button>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <ThemeSelector />

            <div className="flex items-center gap-2.5">
              <div className="hidden sm:block text-right">
                <p className="text-sm font-semibold text-foreground">{account.label}</p>
              </div>

              <div className="relative">
                <Tooltip text="Account menu">
                  <button
                    type="button"
                    aria-label="Open account menu"
                    aria-expanded={menuOpen}
                    onClick={() => setMenuOpen((open) => !open)}
                    className={`shrink-0 rounded-full p-0.5 transition-all ${
                      profileId ? 'ring-2 ring-primary' : 'hover:ring-2 hover:ring-primary/50'
                    }`}
                  >
                    <Avatar
                      src={avatarUrl}
                      fallback={account.label.substring(0, 2).toUpperCase()}
                      size="md"
                    />
                  </button>
                </Tooltip>

                {menuOpen && (
                  <div className="absolute right-0 top-full z-50 mt-2 w-48 rounded-xl border border-border bg-surface p-2 shadow-xl">
                    <button
                      type="button"
                      onClick={() => { setMenuOpen(false); setView('arena'); setProfileId(account.id); }}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-surface-raised"
                    >
                      <UserRound size={16} />
                      My Profile &amp; Friends
                    </button>
                    <button
                      type="button"
                      onClick={() => { setMenuOpen(false); setProfileId(null); setView(view === 'local' ? 'arena' : 'local'); }}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-surface-raised sm:hidden"
                    >
                      <Box size={16} />
                      {view === 'local' ? 'Multiplayer Arena' : 'Solo & Creator'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { void logout(); }}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-red-400 hover:bg-red-500/10"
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

      <main className="mx-auto min-h-0 flex-1 w-full max-w-[1600px] overflow-hidden px-3 py-3 md:px-5">
        <div className="h-full min-h-0" hidden={Boolean(profileId || view === 'local')}>
          <Home
            currentUserId={account.id}
            onOpenProfile={(id) => { setView('arena'); setProfileId(id); }}
            onRoomChange={setActiveRoomId}
          />
        </div>

        {profileId && (
          <div className="h-full min-h-0 overflow-y-auto">
            <ProfilePage
              key={profileId}
              account={account}
              playerId={profileId}
              onOpenProfile={setProfileId}
              onClose={() => setProfileId(null)}
              onUpdated={(person) => {
                setAccount({ id: person.id, label: person.label });
                setAvatarUrl(person.avatarUrl);
              }}
            />
          </div>
        )}

        {view === 'local' && !profileId && (
          <div className="h-full min-h-0 overflow-y-auto">
            <LocalTools onBack={() => setView('arena')} />
          </div>
        )}
      </main>

      <footer className="h-8 shrink-0 border-t border-border flex items-center justify-center gap-4 px-4 text-[10px] font-mono tracking-wider text-muted">
        <span>CUBE.ARENA © 2026</span>
        <a href="/privacy" target="_blank" rel="noopener" className="underline hover:text-primary">Privacy Policy</a>
        <a href="/terms" target="_blank" rel="noopener" className="underline hover:text-primary">Terms of Service</a>
      </footer>
    </div>
  );
}

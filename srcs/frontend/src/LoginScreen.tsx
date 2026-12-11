import { useState, type FormEvent } from 'react';
import { Box, Sparkles } from 'lucide-react';
import type { Account } from '../../core/protocol';
import { api } from './api';
import { Button } from './components/ui/Button';
import { Card } from './components/ui/Card';
import { ThemeSelector } from './theme/ThemeSelector';

export function LoginScreen({
  onLogin,
  onOpenLocalTools,
}: {
  readonly onLogin: (account: Account) => void;
  readonly onOpenLocalTools: () => void;
}) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [label, setLabel] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (isSignUp && !/^[\p{L}\p{N} _-]{2,32}$/u.test(label.trim())) {
      setError('Use a 2–32 character display name with letters, numbers, spaces, underscores or hyphens.');
      return;
    }
    setBusy(true);
    const body = isSignUp
      ? { email: email.trim(), password, label: label.trim() }
      : { email: email.trim(), password };
    const reply = await api<Account>(`/auth/${isSignUp ? 'signup' : 'login'}`, 'POST', body);
    setBusy(false);
    setPassword('');
    if (!reply.ok) {
      setError(reply.error);
      return;
    }
    onLogin(reply.data);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center relative overflow-hidden font-sans px-4 py-10">
      <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
        <Button type="button" variant="secondary" size="sm" onClick={onOpenLocalTools}>
          Solo &amp; Creator
        </Button>
        <ThemeSelector />
      </div>

      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[400px] bg-primary/10 rounded-full blur-[140px]" />
        <div className="absolute bottom-0 left-0 w-[450px] h-[350px] bg-secondary/10 rounded-full blur-[130px]" />
        <div className="absolute inset-0 opacity-[0.08] bg-[linear-gradient(var(--border)_1px,transparent_1px),linear-gradient(90deg,var(--border)_1px,transparent_1px)] bg-[size:55px_55px]" />
      </div>

      <div className="z-10 mb-8 text-center flex flex-col items-center">
        <div className="relative h-20 w-20 mb-5 rounded-2xl bg-gradient-to-br from-primary via-accent to-secondary p-[2px] shadow-[0_0_35px_var(--primary)]">
          <div className="h-full w-full rounded-2xl bg-surface flex items-center justify-center">
            <Box size={38} className="text-primary" strokeWidth={1.8} />
          </div>
        </div>

        <h1 className="text-4xl md:text-5xl font-black tracking-widest text-foreground uppercase font-display">
          Cube<span className="text-primary">Arena</span>
        </h1>

        <div className="flex items-center gap-2 mt-3">
          <Sparkles size={12} className="text-secondary" />
          <span className="text-[11px] text-secondary font-mono tracking-[0.3em]">
            ENTER THE ARENA
          </span>
          <Sparkles size={12} className="text-primary" />
        </div>
      </div>

      <Card className="w-full max-w-md bg-surface/90 border border-border backdrop-blur-xl p-6 md:p-8 z-10 shadow-lg">
        <div className="mb-6">
          <p className="text-[10px] font-mono text-secondary tracking-[0.2em] uppercase mb-2">
            System Authentication
          </p>
          <h2 className="text-xl font-bold font-display text-foreground">
            {isSignUp ? 'Create Your Profile' : 'Welcome Back'}
          </h2>
          <p className="text-xs text-muted mt-2">
            {isSignUp
              ? 'Register your pilot credentials to join the arena.'
              : 'Authenticate to continue your journey.'}
          </p>
        </div>

        <form onSubmit={(event) => { void handleSubmit(event); }} className="space-y-4">
          {isSignUp && (
            <label className="block">
              <span className="block text-xs font-mono text-muted mb-1.5 uppercase tracking-wider">
                Display Name (2–32 characters)
              </span>
              <input
                type="text"
                required
                minLength={2}
                maxLength={32}
                placeholder="Display Name"
                className="w-full p-3 bg-background border border-border rounded-lg text-foreground placeholder:text-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition-all"
                value={label}
                onChange={(event) => setLabel(event.target.value)}
              />
            </label>
          )}

          <label className="block">
            <span className="block text-xs font-mono text-muted mb-1.5 uppercase tracking-wider">
              Email
            </span>
            <input
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              placeholder="pilot@example.com"
              className="w-full p-3 bg-background border border-border rounded-lg text-foreground placeholder:text-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition-all"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>

          <label className="block">
            <span className="block text-xs font-mono text-muted mb-1.5 uppercase tracking-wider">
              Password (15–128 characters)
            </span>
            <input
              type="password"
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              required
              minLength={15}
              maxLength={128}
              placeholder="At least 15 characters"
              className="w-full p-3 bg-background border border-border rounded-lg text-foreground placeholder:text-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition-all"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>

          {error && (
            <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-400">
              {error}
            </p>
          )}

          <Button type="submit" variant="primary" size="lg" isLoading={busy} className="w-full justify-center">
            {isSignUp ? 'Create Account' : 'Sign In'}
          </Button>
        </form>

        <div className="mt-5 flex flex-col items-center gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => { setIsSignUp(!isSignUp); setError(''); }}
            className="text-xs text-muted hover:text-primary transition-colors disabled:opacity-50"
          >
            {isSignUp ? 'Already registered? Sign in here.' : 'New pilot? Create an account.'}
          </button>
        </div>
      </Card>

      <footer className="z-10 mt-8 flex flex-wrap items-center justify-center gap-4 text-[10px] font-mono tracking-[0.2em] text-muted uppercase">
        <span>CubeArena © 2026</span>
        <a href="/privacy" target="_blank" rel="noopener" className="underline hover:text-primary">Privacy Policy</a>
        <a href="/terms" target="_blank" rel="noopener" className="underline hover:text-primary">Terms of Service</a>
      </footer>
    </div>
  );
}

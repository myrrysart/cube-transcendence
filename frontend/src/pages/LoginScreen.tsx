import { useState, type FormEvent } from 'react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Box, Sparkles } from 'lucide-react';
import { api } from '../services/api';

interface LoginScreenProps {
  onLogin: (user: { id: string; name: string; isGuest: boolean }) => void;
}

export default function LoginScreen({ onLogin }: LoginScreenProps) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [label, setLabel] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      if (isSignUp) {
        const account = await api.signup(email, password, label);
        onLogin({
          id: account.id,
          name: account.label,
          isGuest: false,
        });
      } else {
        const account = await api.login(email, password);
        onLogin({
          id: account.id,
          name: account.label,
          isGuest: false,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGuestLogin = async () => {
    setError('');
    setIsLoading(true);

    try {
      const guest = await api.guest();
      onLogin({
        id: guest.id,
        name: guest.label,
        isGuest: guest.isGuest,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Guest login failed.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#10091f] flex flex-col items-center justify-center relative overflow-hidden font-sans px-4 py-10">
      {/* VICE CITY BACKGROUND */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[400px] bg-pink-600/10 rounded-full blur-[140px]" />
        <div className="absolute bottom-0 left-0 w-[450px] h-[350px] bg-cyan-500/10 rounded-full blur-[130px]" />
        <div className="absolute inset-0 opacity-[0.08] bg-[linear-gradient(rgba(255,45,149,0.25)_1px,transparent_1px),linear-gradient(90deg,rgba(255,45,149,0.25)_1px,transparent_1px)] bg-[size:55px_55px]" />
      </div>

      {/* BRANDING */}
      <div className="z-10 mb-8 text-center flex flex-col items-center">
        <div className="relative h-20 w-20 mb-5 rounded-2xl bg-gradient-to-br from-pink-500 via-purple-600 to-cyan-400 p-[2px] shadow-[0_0_35px_rgba(255,45,149,0.3)]">
          <div className="h-full w-full rounded-2xl bg-[#190f2b] flex items-center justify-center">
            <Box size={38} className="text-pink-400" strokeWidth={1.8} />
          </div>
        </div>

        <h1 className="text-4xl md:text-5xl font-black tracking-widest text-white uppercase font-display">
          Cube<span className="text-pink-500">Arena</span>
        </h1>

        <div className="flex items-center gap-2 mt-3">
          <Sparkles size={12} className="text-cyan-400" />
          <span className="text-[11px] text-cyan-300 font-mono tracking-[0.3em]">
            ENTER THE ARENA
          </span>
          <Sparkles size={12} className="text-pink-400" />
        </div>
      </div>

      {/* LOGIN CARD */}
      <Card className="w-full max-w-md bg-[#190f2b]/90 border border-pink-500/25 backdrop-blur-xl p-6 md:p-8 z-10 shadow-[0_0_40px_rgba(255,45,149,0.08)]">
        <div className="mb-6">
          <p className="text-[10px] font-mono text-cyan-400 tracking-[0.2em] uppercase mb-2">
            System Authentication
          </p>
          <h2 className="text-xl font-bold font-display text-white">
            {isSignUp ? 'Create Your Profile' : 'Welcome Back'}
          </h2>
          <p className="text-xs text-purple-200/50 mt-2">
            {isSignUp
              ? 'Register your pilot credentials to join the arena.'
              : 'Authenticate to continue your journey.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-mono text-purple-200/70 mb-2 uppercase tracking-wider">
              Pilot Credentials
            </label>

            {isSignUp && (
              <input
                type="text"
                placeholder="Display Name"
                className="w-full p-3 mb-3 bg-[#10091f] border border-purple-500/30 rounded-lg text-white placeholder:text-purple-300/30 focus:border-pink-500 focus:outline-none focus:ring-1 focus:ring-pink-500 transition-all"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                minLength={2}
                maxLength={32}
                required
              />
            )}

            <input
              type="email"
              placeholder="Email Address"
              className="w-full p-3 bg-[#10091f] border border-purple-500/30 rounded-lg text-white placeholder:text-purple-300/30 focus:border-pink-500 focus:outline-none focus:ring-1 focus:ring-pink-500 transition-all"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={254}
              required
            />
          </div>

          <div>
            <input
              type="password"
              placeholder="Secure Password"
              className="w-full p-3 bg-[#10091f] border border-purple-500/30 rounded-lg text-white placeholder:text-purple-300/30 focus:border-pink-500 focus:outline-none focus:ring-1 focus:ring-pink-500 transition-all"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={15}
              maxLength={128}
              required
            />

            <p className="text-[10px] text-purple-200/40 mt-2">
              Password must contain 15–128 characters.
            </p>
          </div>

          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
              {error}
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={isLoading}
            disabled={isLoading}
            className="w-full justify-center font-bold tracking-wider uppercase mt-4"
          >
            {isSignUp ? 'Create Pilot Profile' : 'Enter CubeArena'}
          </Button>
        </form>

        <div className="mt-6 flex flex-col items-center gap-4">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => {
              setIsSignUp(!isSignUp);
              setError('');
            }}
            className="text-xs font-mono text-purple-200/50 hover:text-pink-400 transition-colors disabled:opacity-50"
          >
            {isSignUp
              ? 'Already registered? Sign in here.'
              : 'New pilot? Create an account.'}
          </button>

          <div className="w-full border-t border-purple-500/20 my-2 relative">
            <span className="absolute left-1/2 -translate-x-1/2 -top-2 bg-[#190f2b] px-3 text-[10px] text-purple-300/40 font-mono uppercase">
              Or
            </span>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            isLoading={isLoading}
            disabled={isLoading}
            className="w-full justify-center font-mono text-xs border-dashed"
            onClick={handleGuestLogin}
          >
            Enter as Guest
          </Button>
        </div>
      </Card>

      <p className="z-10 mt-8 text-[9px] font-mono tracking-[0.25em] text-purple-300/30 uppercase">
        CubeArena · Your Arena Awaits
      </p>
    </div>
  );
}

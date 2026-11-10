import { useState, FormEvent } from 'react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Box } from 'lucide-react';

interface LoginScreenProps {
  onLogin: (user: { id: string; name: string; isGuest: boolean }) => void;
}

export default function LoginScreen({ onLogin }: LoginScreenProps) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onLogin({ id: '4209', name: 'Antor', isGuest: false });
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center relative overflow-hidden font-sans">
      
      {/* Background Glow */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-[120px] pointer-events-none"></div>

      <div className="z-10 mb-8 text-center flex flex-col items-center">
        <div className="h-16 w-16 mb-4 clip-hexagon bg-gradient-to-br from-emerald-500 via-emerald-500 to-cyan-600 flex items-center justify-center shadow-lg shadow-emerald-500/20">
          <Box size={32} className="text-slate-950" />
        </div>
        <h1 className="text-4xl font-black tracking-widest text-white uppercase block">Cube.Arena</h1>
        <span className="text-xs text-emerald-400 font-mono tracking-wider mt-1">NODE_AUTHENTICATION</span>
      </div>

      <Card className="w-full max-w-md bg-slate-900/80 border-slate-800/80 backdrop-blur-md p-8 z-10">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-mono text-slate-400 mb-1 uppercase">Pilot Credentials</label>
            <input 
              type="email" 
              placeholder="Email Address" 
              className="w-full p-3 bg-slate-950 border border-slate-700 rounded-lg text-white focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <input 
              type="password" 
              placeholder="Secure Password" 
              className="w-full p-3 bg-slate-950 border border-slate-700 rounded-lg text-white focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          
          <Button type="submit" variant="primary" size="lg" className="w-full justify-center font-bold tracking-wider uppercase mt-4">
            {isSignUp ? 'Initialize Pilot Profile' : 'Establish Link'}
          </Button>
        </form>

        <div className="mt-6 flex flex-col items-center gap-4">
          <button type="button" onClick={() => setIsSignUp(!isSignUp)} className="text-xs font-mono text-slate-500 hover:text-emerald-400 transition-colors">
            {isSignUp ? 'Existing pilot? Authenticate here.' : 'New pilot? Register here.'}
          </button>
          
          <div className="w-full border-t border-slate-800 my-2 relative">
            <span className="absolute left-1/2 -translate-x-1/2 -top-2 bg-slate-900 px-2 text-[10px] text-slate-600 font-mono uppercase">Or</span>
          </div>

          <Button 
            type="button"
            variant="secondary" 
            size="sm" 
            className="w-full justify-center font-mono text-xs border-dashed"
            onClick={() => onLogin({ id: `guest_${Math.floor(Math.random() * 1000)}`, name: 'Guest_Pilot', isGuest: true })}
          >
            Bypass & Connect as Guest
          </Button>
        </div>
      </Card>
    </div>
  );
}
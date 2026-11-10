import { Avatar } from '../ui/Avatar';
import { Shield } from 'lucide-react';

interface HeaderProps {
  username?: string;
  avatarUrl?: string | null;
  onNavigateProfile: () => void;
  onNavigateHome: () => void;
}

export default function Header({
  username = 'Antor',
  avatarUrl = null,
  onNavigateProfile,
  onNavigateHome,
}: HeaderProps) {
  return (
    <header className="w-full bg-slate-900/80 border-b border-slate-800 backdrop-blur-md px-6 py-4 flex items-center justify-between sticky top-0 z-50">

      {/* Logo / App Title */}
      <div
        onClick={onNavigateHome}
        className="flex items-center gap-2 cursor-pointer group"
      >
        <Shield
          className="text-emerald-400 group-hover:scale-110 transition-transform"
          size={24}
        />

        <span className="font-black tracking-wider text-white text-lg font-mono">
          TRANSCENDENCE
        </span>
      </div>

      {/* Top Right Corner Profile */}
      <div className="flex items-center gap-4">

        <div className="hidden sm:flex flex-col text-right font-mono">
          <span className="text-xs text-slate-200 font-bold">
            {username}
          </span>

          <span className="text-[9px] text-emerald-400 uppercase tracking-widest">
            Online Node
          </span>
        </div>

        {/* Click Avatar to Navigate to Profile */}
        <button
          type="button"
          onClick={onNavigateProfile}
          className="h-10 w-10 rounded-full overflow-hidden border-2 border-emerald-500/60 hover:border-emerald-400 cursor-pointer shadow-[0_0_10px_rgba(52,211,153,0.2)] hover:scale-105 transition-all flex items-center justify-center bg-slate-950"
          title="View Profile"
          aria-label="Go to profile"
        >
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={username}
              className="h-full w-full object-cover"
            />
          ) : (
            <Avatar
              fallback={username.substring(0, 2).toUpperCase()}
              size="sm"
              className="h-full w-full"
            />
          )}
        </button>

      </div>
    </header>
  );
}
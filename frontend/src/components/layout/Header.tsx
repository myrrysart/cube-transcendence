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
    <header className="sticky top-0 z-50 flex w-full items-center justify-between border-b border-pink-500/20 bg-[#130b22]/90 px-6 py-4 shadow-[0_4px_25px_rgba(255,45,149,0.06)] backdrop-blur-xl">
      <div
        onClick={onNavigateHome}
        className="group flex cursor-pointer items-center gap-3"
      >
        <Shield
          className="text-pink-400 transition-all duration-300 group-hover:scale-110 group-hover:drop-shadow-[0_0_8px_rgba(255,45,149,0.8)]"
          size={26}
        />

        <span className="font-display text-lg font-extrabold tracking-widest text-white transition-colors group-hover:text-pink-300">
          TRANSCENDENCE
        </span>
      </div>

      <div className="flex items-center gap-4">
        <div className="hidden flex-col text-right sm:flex">
          <span className="text-sm font-bold tracking-wide text-purple-100">
            {username}
          </span>

          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-400">
            ● Online Node
          </span>
        </div>

        <button
          type="button"
          onClick={onNavigateProfile}
          className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border-2 border-pink-500/60 bg-[#10091f] shadow-[0_0_12px_rgba(255,45,149,0.2)] transition-all hover:scale-105 hover:border-pink-400 hover:shadow-[0_0_18px_rgba(255,45,149,0.5)]"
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

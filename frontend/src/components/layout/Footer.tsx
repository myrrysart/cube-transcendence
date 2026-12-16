import { Link } from 'react-router-dom';

export const Footer = () => {
  return (
    <footer className="w-full border-t border-purple-500/20 bg-[#130b22]/90 px-6 py-5 text-sm text-purple-200/60">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 sm:flex-row">
        <p className="tracking-wide">
          © 2026 ft_transcendence. All rights reserved.
        </p>

        <div className="flex gap-6 font-semibold">
          <Link
            to="/terms"
            className="transition-colors hover:text-pink-400"
          >
            Terms of Service
          </Link>

          <Link
            to="/privacy"
            className="transition-colors hover:text-cyan-400"
          >
            Privacy Policy
          </Link>
        </div>
      </div>
    </footer>
  );
};

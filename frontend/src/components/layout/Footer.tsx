import { Link } from 'react-router-dom';

export const Footer = () => {
  return (
    <footer className="w-full border-t border-slate-800 bg-slate-950 py-4 px-6 text-sm text-slate-400">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <p>© 2026 ft_transcendence. All rights reserved.</p>
        <div className="flex gap-6">
          <Link to="/terms" className="hover:text-emerald-400 transition-colors">
            Terms of Service
          </Link>
          <Link to="/privacy" className="hover:text-emerald-400 transition-colors">
            Privacy Policy
          </Link>
        </div>
      </div>
    </footer>
  );
};

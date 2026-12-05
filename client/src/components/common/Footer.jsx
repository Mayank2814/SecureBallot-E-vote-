import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';

const CURRENT_YEAR = new Date().getFullYear();

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-slate-900 text-slate-300">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-blue-400" />
              <span className="text-base font-semibold text-white">SecureBallot</span>
              <span className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                Academic Prototype
              </span>
            </div>
            <p className="mt-2 max-w-md text-xs leading-relaxed text-slate-400">
              Final-year B.Tech Computer Science project exploring verifiable, privacy-aware
              electronic voting. Not a certified production election system.
            </p>
          </div>

          <div className="flex flex-wrap gap-6 text-sm text-slate-400">
            <Link to="/" className="transition-colors hover:text-white">
              Home
            </Link>
            <Link to="/login" className="transition-colors hover:text-white">
              Login
            </Link>
            <Link to="/register" className="transition-colors hover:text-white">
              Register
            </Link>
            <Link to="/voter/dashboard" className="transition-colors hover:text-white">
              Voter Portal
            </Link>
            <Link to="/admin/dashboard" className="transition-colors hover:text-white">
              Admin Portal
            </Link>
          </div>
        </div>

        <div className="mt-8 border-t border-slate-800 pt-6 text-xs text-slate-500">
          &copy; {CURRENT_YEAR} SecureBallot. Built with React, Express, MongoDB &amp; C++.
        </div>
      </div>
    </footer>
  );
}

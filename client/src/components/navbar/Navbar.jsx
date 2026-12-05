import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ShieldCheck, Menu, X, LogOut } from 'lucide-react';
import Button from '../common/Button';
import { useAuth } from '../../hooks/useAuth';

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const dashboardPath =
    user?.role === 'admin' ? '/admin/dashboard' : '/voter/dashboard';

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate('/login');
  };

  const linkClass = ({ isActive }) =>
    `text-sm font-medium transition-colors ${
      isActive ? 'text-blue-700' : 'text-slate-600 hover:text-slate-900'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5 text-slate-900">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
            <ShieldCheck className="h-5 w-5 text-blue-400" />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-lg font-semibold tracking-tight">SecureBallot</span>
            <span className="hidden rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700 sm:inline-block">
              v1.0
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-7 md:flex">
          <NavLink to="/" className={linkClass}>
            Home
          </NavLink>
          {isAuthenticated && (
            <>
              <NavLink to={dashboardPath} className={linkClass}>
                {user?.role === 'admin' ? 'Admin Dashboard' : 'Voter Dashboard'}
              </NavLink>
              <NavLink to="/results" className={linkClass}>
                Election Results
              </NavLink>
            </>
          )}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {isAuthenticated ? (
            <>
              <span className="text-xs font-medium text-slate-600">
                {user?.fullName} ({user?.role})
              </span>
              <Button variant="secondary" size="sm" onClick={handleLogout}>
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </Button>
            </>
          ) : (
            <>
              <Button to="/login" variant="ghost" size="md">
                Login
              </Button>
              <Button to="/register" variant="primary" size="md">
                Get Started
              </Button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-2">
            <NavLink
              to="/"
              onClick={() => setMobileOpen(false)}
              className="rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Home
            </NavLink>
            {isAuthenticated && (
              <NavLink
                to={dashboardPath}
                onClick={() => setMobileOpen(false)}
                className="rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Dashboard
              </NavLink>
            )}
          </nav>
          <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4">
            {isAuthenticated ? (
              <Button variant="secondary" onClick={handleLogout}>
                <LogOut className="h-4 w-4" />
                Logout ({user?.fullName})
              </Button>
            ) : (
              <>
                <Button to="/login" variant="secondary" onClick={() => setMobileOpen(false)}>
                  Login
                </Button>
                <Button to="/register" variant="primary" onClick={() => setMobileOpen(false)}>
                  Get Started
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

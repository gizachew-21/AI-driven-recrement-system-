import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { LogOut, BriefcaseBusiness, User, ShieldCheck, Sun, Moon, Menu, X } from 'lucide-react';

const roleDashboard: Record<string, string> = {
  system_admin: '/system-admin',
  hr: '/hr',
  candidate: '/dashboard',
};

const roleLabel: Record<string, string> = {
  system_admin: 'System Admin',
  hr: 'HR',
  candidate: '',
};

const NAV_LINKS = [
  { label: 'Home',       path: '/'      },
  { label: 'About Us',   path: '/about' },
  { label: 'Jobs',       path: '/jobs'  },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => { logout(); navigate('/login'); setIsMenuOpen(false); };

  const handleContactUs = () => {
    setIsMenuOpen(false);
    if (location.pathname === '/about') {
      document.getElementById('team-section')?.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate('/about');
      // scroll after navigation completes
      setTimeout(() => {
        document.getElementById('team-section')?.scrollIntoView({ behavior: 'smooth' });
      }, 300);
    }
  };

  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  const isHome = location.pathname === '/';
  const isLight = theme === 'light';

  // Close menu on route change
  useEffect(() => {
    setIsMenuOpen(false);
  }, [location.pathname]);

  // Navbar style adapts: light-theme home gets a white/frosted look
  const navStyle = isHome
    ? {
        background: 'var(--nav-bg)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        borderBottom: '1px solid var(--nav-border)',
        boxShadow: 'var(--nav-shadow)',
      }
    : { background: 'linear-gradient(135deg, #312e81, #4c1d95)', boxShadow: '0 2px 16px rgba(0,0,0,0.2)' };

  // Text colour uses CSS variables — works for both themes
  const textCls   = isHome ? 'text-[var(--nav-text)]'   : 'text-white';
  const mutedCls  = isHome ? 'text-[var(--nav-muted)]'  : 'text-white/70';
  const hoverCls  = isHome ? 'hover:text-[var(--nav-text)]' : 'hover:text-white';
  const activeCls = isHome
    ? 'text-[var(--accent)] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-[var(--accent)] after:rounded-full'
    : 'text-white after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-gradient-to-r after:from-indigo-400 after:to-purple-400 after:rounded-full';

  return (
    <nav
      className="fixed top-0 left-0 right-0 z-50 transition-all duration-300"
      style={navStyle}
    >
      <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between">

        {/* Left — Logo */}
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-md">
            <BriefcaseBusiness size={18} className="text-white" />
          </div>
          <span className={`text-lg font-bold tracking-tight ${textCls}`}>RecruitAI</span>
        </Link>

        {/* Center — Nav links (Desktop) */}
        <div className="hidden md:flex items-center justify-center gap-8">
          {NAV_LINKS.map(({ label, path }) => (
            <Link
              key={path}
              to={path}
              className={`text-sm font-medium transition-all duration-200 relative pb-0.5 ${
                isActive(path) ? activeCls : `${mutedCls} ${hoverCls}`
              }`}
            >
              {label}
            </Link>
          ))}
          <button
            onClick={handleContactUs}
            className={`text-sm font-medium transition-all duration-200 relative pb-0.5 ${mutedCls} ${hoverCls}`}
          >
            Contact Us
          </button>
        </div>

        {/* Right — Theme toggle + Auth (Desktop) */}
        <div className="hidden md:flex items-center justify-end gap-3">
          <button
            onClick={toggle}
            aria-label={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
            className="w-8 h-8 rounded-full flex items-center justify-center transition-all duration-300 hover:scale-110"
            style={{
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
              border: '1px solid var(--nav-border)',
            }}
          >
            {isLight ? <Moon size={15} strokeWidth={2} /> : <Sun size={15} strokeWidth={2} />}
          </button>

          {user ? (
            <>
              {user.role !== 'candidate' && (
                <span className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-full"
                  style={{ background: 'var(--accent-soft)', color: 'var(--accent)', border: '1px solid var(--nav-border)' }}>
                  <ShieldCheck size={11} />
                  {roleLabel[user.role]}
                </span>
              )}
              <Link
                to={roleDashboard[user.role] || '/'}
                className={`flex items-center gap-1.5 transition-colors text-sm ${mutedCls} ${hoverCls}`}
              >
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center text-white text-xs font-bold">
                  {user.name?.[0]?.toUpperCase()}
                </div>
                <span className="hidden lg:inline">{user.name}</span>
              </Link>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-all"
                style={{ background: 'var(--accent-soft)', color: 'var(--nav-text)', border: '1px solid var(--nav-border)' }}
              >
                <LogOut size={14} />
                <span className="hidden lg:inline">Logout</span>
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className={`transition-colors text-sm font-medium ${mutedCls} ${hoverCls}`}>
                Login
              </Link>
              <Link
                to="/register"
                className="text-sm font-semibold px-4 py-2 rounded-lg text-white transition-all duration-200 hover:opacity-90 hover:scale-[1.02]"
                style={{ background: 'linear-gradient(135deg, #6366f1, #a855f7)' }}
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        {/* Mobile Toggle Button */}
        <div className="flex md:hidden items-center gap-3">
          <button
            onClick={toggle}
            className="w-8 h-8 rounded-full flex items-center justify-center"
            style={{ background: 'var(--accent-soft)', color: 'var(--accent)', border: '1px solid var(--nav-border)' }}
          >
            {isLight ? <Moon size={15} strokeWidth={2} /> : <Sun size={15} strokeWidth={2} />}
          </button>
          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className={`p-1.5 rounded-lg transition-colors ${textCls}`}
            aria-label="Toggle menu"
          >
            {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      <div
        className={`md:hidden overflow-hidden transition-all duration-300 ease-in-out ${
          isMenuOpen ? 'max-h-96 opacity-100 border-t border-[var(--nav-border)]' : 'max-h-0 opacity-0 pointer-events-none'
        }`}
        style={{ background: isHome ? 'var(--nav-bg)' : 'linear-gradient(135deg, #312e81, #4c1d95)' }}
      >
        <div className="px-6 py-6 flex flex-col gap-5">
          {NAV_LINKS.map(({ label, path }) => (
            <Link
              key={path}
              to={path}
              className={`text-base font-medium transition-colors ${
                isActive(path) ? (isHome ? 'text-[var(--accent)]' : 'text-indigo-300') : mutedCls
              }`}
            >
              {label}
            </Link>
          ))}
          <button
            onClick={handleContactUs}
            className={`text-base font-medium transition-colors text-left ${mutedCls}`}
          >
            Contact Us
          </button>
          <div className="h-px bg-[var(--nav-border)] my-1" />
          {user ? (
            <>
              <Link
                to={roleDashboard[user.role] || '/'}
                className={`flex items-center gap-3 text-base font-medium ${textCls}`}
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center text-white text-xs font-bold">
                  {user.name?.[0]?.toUpperCase()}
                </div>
                {user.name}
              </Link>
              <button
                onClick={handleLogout}
                className="flex items-center gap-3 text-base font-medium text-red-500"
              >
                <LogOut size={18} />
                Logout
              </button>
            </>
          ) : (
            <div className="flex flex-col gap-4">
              <Link to="/login" className={`text-base font-medium ${mutedCls}`}>
                Login
              </Link>
              <Link
                to="/register"
                className="text-center text-base font-semibold py-3 rounded-xl text-white shadow-lg"
                style={{ background: 'linear-gradient(135deg, #6366f1, #a855f7)' }}
              >
                Get Started
              </Link>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}


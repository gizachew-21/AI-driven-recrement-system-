import { useState, ReactNode, useRef, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Menu as MenuIcon, LogOut, ChevronRight, User, KeyRound, Sun, Moon, X } from 'lucide-react';

export interface NavItem {
  label: string;
  path: string;
  icon: ReactNode;
}

interface Props {
  title: string;
  subtitle?: string;
  navItems: NavItem[];
  children: ReactNode;
  accentColor?: string;  // kept for API compat — ignored, sidebar uses design system
  profilePath?: string;
}

export default function DashboardLayout({
  title,
  subtitle,
  navItems,
  children,
  profilePath,
}: Props) {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const isLight = theme === 'light';
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setIsMobileOpen(false);
  }, [location.pathname]);

  const handleLogout = () => { logout(); navigate('/login'); };

  const initials = user?.name
    ? user.name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : 'U';

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: 'var(--dash-bg)' }}>

      {/* ── Mobile Backdrop ── */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] md:hidden transition-opacity duration-300"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* ── Sidebar ── */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col text-white transition-all duration-300 transform 
          ${isMobileOpen ? 'translate-x-0' : '-translate-x-full'} 
          md:relative md:translate-x-0 shrink-0 ${collapsed ? 'w-16' : 'w-56'}
        `}
        style={{ background: 'var(--dash-sidebar)' }}
      >
        {/* Brand */}
        <div className="flex items-center justify-between px-4 py-5 border-b border-white/10">
          {(!collapsed || isMobileOpen) && (
            <span className="font-bold text-base tracking-wide truncate">RecruitAI</span>
          )}
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="hidden md:block text-white/60 hover:text-white transition-colors ml-auto"
          >
            {collapsed ? <ChevronRight size={20} /> : <ChevronRight size={20} className="rotate-180" />}
          </button>
          <button
            onClick={() => setIsMobileOpen(false)}
            className="md:hidden text-white/60 hover:text-white transition-colors ml-auto"
          >
            <X size={20} />
          </button>
        </div>

        {/* Nav items */}
        <nav className="flex-1 py-4 space-y-0.5 px-2 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${isActive
                  ? 'text-white'
                  : 'text-white/60 hover:text-white hover:bg-white/8'
                }`
              }
              style={({ isActive }) =>
                isActive ? { background: 'var(--accent)' } : {}
              }
            >
              <span className="shrink-0">{item.icon}</span>
              {(!collapsed || isMobileOpen) && <span className="truncate">{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        {/* Logout */}
        <div className="px-2 pb-4 border-t border-white/10 pt-3">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium text-white/50 hover:text-white hover:bg-white/8 transition-all duration-200"
          >
            <LogOut size={18} className="shrink-0" />
            {(!collapsed || isMobileOpen) && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* ── Main area ── */}
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* Top bar */}
        <header
          className="px-4 md:px-6 py-3 flex items-center justify-between shrink-0 transition-colors duration-300"
          style={{ background: 'var(--dash-card)', borderBottom: '1px solid var(--dash-border)', boxShadow: 'var(--dash-shadow)' }}
        >
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsMobileOpen(true)}
              className="md:hidden p-1.5 rounded-lg transition-colors hover:bg-gray-100 dark:hover:bg-gray-800"
              style={{ color: 'var(--text-primary)' }}
            >
              <MenuIcon size={22} />
            </button>
            <div>
              <h1 className="text-base md:text-lg font-bold truncate max-w-[150px] sm:max-w-none" style={{ color: 'var(--text-primary)' }}>{title}</h1>
              {subtitle && <p className="hidden sm:block text-xs" style={{ color: 'var(--text-muted)' }}>{subtitle}</p>}
            </div>
          </div>

          {/* Avatar + dropdown + Toggle */}
          <div className="flex items-center gap-2 md:gap-4">
            {/* Theme Toggle */}
            <button
              onClick={toggle}
              aria-label={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
              className="w-8 h-8 rounded-full flex items-center justify-center transition-all duration-300 hover:scale-110"
              style={{
                background: 'var(--accent-soft)',
                color: 'var(--accent)',
                border: '1px solid var(--dash-border)',
              }}
            >
              {isLight
                ? <Moon size={15} strokeWidth={2} />
                : <Sun size={15} strokeWidth={2} />}
            </button>

            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setProfileOpen((o) => !o)}
                className="flex items-center gap-2 md:gap-3 hover:opacity-80 transition-opacity"
              >
                <div className="text-right hidden sm:block">
                  <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{user?.name}</p>
                  <p className="text-xs capitalize" style={{ color: 'var(--text-muted)' }}>
                    {user?.role?.replace('_', ' ')}
                  </p>
                </div>
                <div
                  className="w-8 h-8 md:w-9 md:h-9 rounded-full flex items-center justify-center text-xs md:text-sm font-bold select-none text-white"
                  style={{ background: 'var(--accent)' }}
                >
                  {initials}
                </div>
              </button>

              {/* Dropdown */}
              {profileOpen && (
                <div
                  className="absolute right-0 top-12 w-48 md:w-52 rounded-xl z-50 overflow-hidden"
                  style={{ background: 'var(--dash-card)', border: '1px solid var(--dash-border)', boxShadow: 'var(--dash-shadow)' }}
                >
                  <div className="px-4 py-3 border-b" style={{ borderColor: 'var(--dash-border)', background: 'var(--dash-bg)' }}>
                    <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>{user?.name}</p>
                    <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>{user?.email}</p>
                    <span
                      className="inline-block mt-1 text-xs px-2 py-0.5 rounded-full capitalize"
                      style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                    >
                      {user?.role?.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="py-1">
                    {profilePath && (
                      <button
                        onClick={() => { setProfileOpen(false); navigate(profilePath); }}
                        className="flex items-center gap-2 w-full px-4 py-2.5 text-sm transition-opacity hover:opacity-70"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        <User size={15} style={{ color: 'var(--text-muted)' }} /> My Profile
                      </button>
                    )}
                    <button
                      onClick={() => { setProfileOpen(false); navigate(profilePath || '#'); }}
                      className="flex items-center gap-2 w-full px-4 py-2.5 text-sm transition-opacity hover:opacity-70"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      <KeyRound size={15} style={{ color: 'var(--text-muted)' }} /> Change Password
                    </button>
                    <div className="border-t mt-1 pt-1" style={{ borderColor: 'var(--dash-border)' }}>
                      <button
                        onClick={handleLogout}
                        className="flex items-center gap-2 w-full px-4 py-2.5 text-sm transition-opacity hover:opacity-70"
                        style={{ color: 'var(--status-error-text)' }}
                      >
                        <LogOut size={15} /> Logout
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 transition-colors duration-300" style={{ background: 'var(--dash-bg)' }}>
          {children}
        </main>
      </div>
    </div>
  );
}


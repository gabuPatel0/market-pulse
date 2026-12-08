import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  Briefcase,
  Building2,
  Contact,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Megaphone,
  Menu,
  UserCog,
  Users,
  UsersRound,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { NotificationBell } from '../components/NotificationBell';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/companies', label: 'Companies', icon: Building2 },
  { to: '/contacts', label: 'Contacts', icon: Contact },
  { to: '/leads', label: 'Leads', icon: Briefcase },
  { to: '/tasks', label: 'Tasks', icon: ListTodo },
  { to: '/campaigns', label: 'Campaigns', icon: Megaphone },
  { to: '/activities', label: 'Activity feed', icon: Activity },
  { to: '/teams', label: 'Teams', icon: UsersRound, roles: ['Admin', 'Sales Manager'] },
  { to: '/admin/users', label: 'Users', icon: Users, roles: ['Admin'] },
  { to: '/profile', label: 'Profile', icon: UserCog },
];

const NAV_GROUPS = [
  { label: 'Pipeline', paths: ['/', '/companies', '/contacts', '/leads'] },
  { label: 'Execution', paths: ['/tasks', '/campaigns', '/activities'] },
  { label: 'Workspace', paths: ['/teams', '/admin/users', '/profile'] },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.roles || (user?.role && item.roles.includes(user.role))
  );

  const groupedNav = NAV_GROUPS.map((group) => ({
    ...group,
    items: visibleNav.filter((item) => group.paths.includes(item.to)),
  })).filter((group) => group.items.length > 0);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const navContent = (
    <nav className="mp-sidebar-nav" aria-label="Main navigation">
      {groupedNav.map((group) => (
        <div key={group.label} className="mp-sidebar-group">
          <div className="mp-sidebar-label">{group.label}</div>
          {group.items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className="mp-sidebar-link"
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#f8f9fb] text-slate-900 flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-blue-700 focus:px-3.5 focus:py-2 focus:text-xs focus:font-medium focus:text-white"
      >
        Skip to content
      </a>

      <aside className="hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col h-full min-h-0 border-r border-slate-200 bg-[#f1f4f8]">
        <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-slate-200 px-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-md px-1 py-1 text-slate-900 hover:text-blue-700"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-blue-700 text-white">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold tracking-[-0.01em]">MarketPulse</span>
          </Link>
        </div>
        {navContent}
        <div className="shrink-0 border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
          <p className="font-medium text-slate-800 truncate">{user?.name}</p>
          <p className="truncate">{user?.role || 'Pending approval'}</p>
        </div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 !mt-0 z-40 flex lg:hidden overscroll-contain"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace navigation"
        >
          <div
            className="fixed inset-0 bg-slate-900/35"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 flex w-64 max-w-[82vw] flex-col bg-[#f1f4f8] border-r border-slate-200">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-blue-700 text-white">
                  <Activity className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold tracking-[-0.01em] text-slate-900">
                  MarketPulse
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-md p-1.5 text-slate-600 hover:bg-white hover:text-slate-900"
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {navContent}
          </aside>
        </div>
      )}

      <div className="flex flex-1 flex-col min-w-0 h-full min-h-0 overflow-hidden">
        <header className="shrink-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900 lg:hidden"
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <Link to="/" className="text-sm font-semibold text-slate-900 lg:hidden truncate">
              MarketPulse
            </Link>
            <span className="hidden lg:inline-flex items-center rounded-md border border-slate-200 bg-[#f1f4f8] px-2 py-0.5 text-xs font-medium text-slate-600">
              Revenue Intelligence CRM
            </span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <NotificationBell />
            <div className="hidden sm:flex items-center gap-2 border-l border-slate-200 pl-3">
              <span className="text-sm font-medium text-slate-800">{user?.name}</span>
              <span className="inline-flex items-center rounded-md border border-slate-200 bg-[#f1f4f8] px-2 py-0.5 text-xs font-medium text-slate-700">
                {user?.role || 'Pending'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="mp-btn-secondary px-2.5 py-1.5 text-xs"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 lg:p-8 focus:outline-none"
        >
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

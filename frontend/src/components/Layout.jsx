/**
 * Layout.jsx
 * ----------
 * The application shell from wf_dashboard.png: a top bar carrying the app name
 * and the current page title with a profile control on the right, and a left
 * sidebar with the six navigation items.
 */
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';

/** Manager navigation, in the order shown on the wireframe. */
const MANAGER_NAV = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/projects', label: 'Projects' },
  { to: '/sprints', label: 'Sprints' },
  { to: '/tasks', label: 'Tasks' },
  { to: '/workload', label: 'Workload' },
  { to: '/reports', label: 'Reports' },
  // Not on the original wireframe — added because developers have to be
  // created and given capacity somewhere before the AI features can run.
  { to: '/team', label: 'Team' },
];

/** Developers get a deliberately simpler view. */
const DEVELOPER_NAV = [{ to: '/my-work', label: 'My Work' }];

const PAGE_TITLES = {
  '/dashboard': 'Dashboard',
  '/projects': 'Projects',
  '/sprints': 'Sprints',
  '/tasks': 'Tasks',
  '/workload': 'Workload Analysis',
  '/reports': 'Reports',
  '/team': 'Team',
  '/my-work': 'My Work',
};

export default function Layout() {
  const { user, logout, isDeveloper } = useAuth();
  const location = useLocation();
  const nav = isDeveloper ? DEVELOPER_NAV : MANAGER_NAV;

  // The title follows the route; sprint sub-pages set their own heading.
  const title =
    PAGE_TITLES[location.pathname] ||
    (location.pathname.startsWith('/sprints/') ? 'Sprint Detail' : 'SprintLens');

  return (
    <div className="min-h-screen bg-ink-100">
      <TopBar title={title} user={user} onLogout={logout} />

      <div className="mx-auto flex max-w-[1400px] gap-6 px-6 py-6">
        <aside className="w-52 shrink-0">
          <nav className="card p-2">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `block rounded-md px-3 py-2.5 text-sm transition-colors ${
                    isActive ? 'bg-ink-100 font-semibold text-ink-900' : 'text-ink-600 hover:bg-ink-50 hover:text-ink-900'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 pb-10">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function TopBar({ title, user, onLogout }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onClick = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const initials = (user?.name || '?')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="border-b border-ink-200 bg-white">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-6">
        <div className="flex items-baseline gap-3">
          <span className="text-[15px] font-bold tracking-tight text-ink-900">SprintLens</span>
          <span className="text-ink-300">|</span>
          <span className="text-[15px] font-medium text-ink-700">{title}</span>
        </div>

        <div className="relative" ref={ref}>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label="Profile menu"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-ink-300 bg-ink-50
                       text-xs font-semibold text-ink-700 hover:border-ink-500"
          >
            {initials}
          </button>

          {open && (
            <div className="absolute right-0 z-30 mt-2 w-56 rounded-lg border border-ink-200 bg-white p-1 shadow-lg">
              <div className="border-b border-ink-100 px-3 py-2.5">
                <p className="truncate text-sm font-medium text-ink-900">{user?.name}</p>
                <p className="truncate text-xs text-ink-500">{user?.email}</p>
                <p className="mt-1 text-xs text-ink-500">{user?.role}</p>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="mt-1 w-full rounded-md px-3 py-2 text-left text-sm text-ink-700 hover:bg-ink-50"
              >
                Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

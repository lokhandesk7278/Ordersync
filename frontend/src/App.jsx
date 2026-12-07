import { useEffect, useState } from 'react';
import { api } from './api.js';
import { ToastProvider } from './components/ui.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Orders from './pages/Orders.jsx';
import Warehouse from './pages/Warehouse.jsx';
import Logs from './pages/Logs.jsx';

const PAGES = [
  { path: '/dashboard', label: 'Dashboard', component: Dashboard },
  { path: '/orders', label: 'Orders', component: Orders },
  { path: '/warehouse', label: 'Warehouse', component: Warehouse },
  { path: '/logs', label: 'Integration logs', component: Logs },
];

function currentPath() {
  const path = window.location.hash.replace(/^#/, '');
  return PAGES.some((p) => p.path === path) ? path : '/dashboard';
}

/** Pings the backend every 20 seconds so the sidebar can show whether it is reachable. */
function useBackendStatus() {
  const [online, setOnline] = useState(null);
  useEffect(() => {
    let alive = true;
    const ping = () =>
      api
        .stats()
        .then(() => alive && setOnline(true))
        .catch(() => alive && setOnline(false));
    ping();
    const timer = setInterval(ping, 20000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);
  return online;
}

export default function App() {
  const [path, setPath] = useState(currentPath());
  const online = useBackendStatus();

  useEffect(() => {
    const onHash = () => setPath(currentPath());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const Page = PAGES.find((p) => p.path === path).component;

  return (
    <ToastProvider>
      <div className="shell">
        <aside className="sidebar">
          <div className="brand">
            <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
              <rect x="2" y="3" width="11" height="11" rx="2" fill="#6CC3DB" />
              <rect x="15" y="14" width="11" height="11" rx="2" fill="#F2F5F8" />
              <path d="M13 8.5h5.5a3 3 0 0 1 3 3V14M15 19.5H9.5a3 3 0 0 1-3-3V14" stroke="#6CC3DB" strokeWidth="1.8" fill="none" />
            </svg>
            <span>OrderSync</span>
          </div>
          <nav>
            {PAGES.map((p) => (
              <a key={p.path} href={`#${p.path}`} className={p.path === path ? 'active' : ''} aria-current={p.path === path ? 'page' : undefined}>
                {p.label}
              </a>
            ))}
          </nav>
          <div className="sidebar-foot">
            <span className={`dot ${online === null ? '' : online ? 'dot-ok' : 'dot-bad'}`} />
            {online === null ? 'Checking backend' : online ? 'Backend connected' : 'Backend unreachable'}
          </div>
        </aside>
        <main className="content">
          <Page />
        </main>
      </div>
    </ToastProvider>
  );
}

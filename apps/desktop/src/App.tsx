import { useEffect, useMemo, useState, type ComponentType } from 'react';
import AppShell from './app/AppShell';
import './App.css';
import './styles/PageSkin.css';
import { type TabId } from './app/tabs';

import HomePage from './pages/HomePage';
import ItemsPage from './pages/ItemsPage';
import MovementsPage from './pages/MovementsPage';
import AuditLogsPage from './pages/AuditLogsPage';
import UsersPage from './pages/UsersPage';
import SettingsPage from './pages/SettingsPage';

import { ToastProvider } from './components/ui/Toasts';
import LoginView from './components/LoginView';
import { getToken } from './api';

/* ------- App autenticada ------- */
function MainApp({ tab, onTab }: { tab: TabId; onTab: (t: TabId) => void }) {
  const PageMap: Record<TabId, ComponentType<any>> = useMemo(() => ({
    home: HomePage,
    items: ItemsPage,
    movs: MovementsPage,
    audits: AuditLogsPage,
    users: UsersPage,
    settings: SettingsPage,
  }), []);

  const Page = PageMap[tab] ?? HomePage;

  return (
    <AppShell tab={tab} onTab={onTab}>
      <Page />
    </AppShell>
  );
}

/* ======================
   APP
   ====================== */
export default function App() {
  // Sesión
  const [ok, setOk] = useState<boolean>(() => !!getToken());

  // Pestaña actual (recordamos la última usada)
  const [tab, setTab] = useState<TabId>(() => {
    const saved = localStorage.getItem('last-tab') as TabId | null;
    return saved ?? 'home';
  });

  // Exponer función global para navegar desde HomePage (y otros)
  useEffect(() => {
    (window as any).appGoToTab = (id: TabId) => {
      setTab(id);
    };

    return () => {
      delete (window as any).appGoToTab;
    };
  }, []);

  // Sync sesión entre pestañas/visibilidad
  useEffect(() => {
    const sync = () => setOk(!!getToken());
    const onStorage = (e: StorageEvent) => {
      if (e.storageArea === localStorage) sync();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') sync();
    };
    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Guardar última pestaña
  useEffect(() => {
    localStorage.setItem('last-tab', tab);
  }, [tab]);

  return (
    <ToastProvider>
      {ok
        ? <MainApp tab={tab} onTab={setTab} />
        : <LoginView onOk={() => setOk(true)} />}
    </ToastProvider>
  );
}

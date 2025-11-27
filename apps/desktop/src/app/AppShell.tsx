import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { LogOut } from 'lucide-react';
import { TABS, type TabId, DEFAULT_TAB } from './tabs';
import { getUser, logout as doLogout } from '../api';
import type { Role } from '../api/types';
import '../styles/AppShell.css';

type Me = { id: string; username: string; role: Role } | null;

export default function AppShell({
  tab,
  onTab,
  children,
}: {
  tab: TabId;
  onTab: (t: TabId) => void;
  children?: ReactNode;
}) {
  // ===== Sesión (lee del storage) =====
  const [me, setMe] = useState<Me>(() => getUser());

  // Opcional: escuchar cambios de sesión desde otras pestañas/acciones
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'user' || e.key === 'token') setMe(getUser());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const isAdmin = me?.role === 'ADMIN';

  // Tabs visibles según rol
  const VISIBLE_TABS = useMemo(
    () => TABS.filter(t => !t.admin || isAdmin),
    [isAdmin]
  );

  // Si la tab actual no es visible -> redirigir
  const current = VISIBLE_TABS.find(t => t.id === tab);
  useEffect(() => {
    if (!current) {
      const fallback =
        VISIBLE_TABS.find(t => t.id === DEFAULT_TAB)?.id ?? VISIBLE_TABS[0]?.id;
      if (fallback) onTab(fallback as TabId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, VISIBLE_TABS]);

  const CurrentIcon = current?.Icon;

  return (
    <div className="shell" role="application">
      {/* SIDEBAR */}
      <aside className="shell__sidebar" role="navigation" aria-label="Menú principal">
        {/* Branding */}
        <div className="shell__title" aria-label="Inventario - Inicio">
          <span className="dot" aria-hidden />
          <strong>INVENTARIO</strong>
        </div>

        {/* Nav */}
        <nav className="shell__nav" aria-label="Navegación">
          {VISIBLE_TABS.map(t => {
            const Icon = t.Icon;
            const isActive = !!current && t.id === current.id;
            return (
              <button
                key={t.id}
                type="button"
                className={`shell__link ${isActive ? 'is-active' : ''}`}
                onClick={() => onTab(t.id)}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon />
                <span>{t.label}</span>
              </button>
            );
          })}

          {/* Línea separadora */}
          <hr className="shell__sep" />

          {/* Info de sesión + Salir */}
          <div className="shell__session">
            Sesión: <strong>{me?.username ?? '—'}</strong> ({me?.role ?? '—'})
          </div>

          <button
            type="button"
            className="shell__logout"
            onClick={() => {
              doLogout();
              location.reload();
            }}
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
          >
            <LogOut />
            Salir
          </button>
        </nav>
      </aside>

      {/* MAIN */}
      <main className="shell__main" role="main">
        {/* Encabezado visual */}
        <header className="shell__header" aria-live="polite">
          {!children && current && (
            <h1 className="shell__title">
              {CurrentIcon && (
                <span aria-hidden className="i">
                  <CurrentIcon />
                </span>
              )}
              {current.label.toUpperCase()}
            </h1>
          )}
        </header>

        {/* Contenido de la pestaña */}
        <section
          className="shell__page"
          aria-label={`Contenido: ${current?.label ?? ''}`}
        >
          {children}
        </section>
      </main>
    </div>
  );
}

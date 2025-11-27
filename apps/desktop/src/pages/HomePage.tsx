// src/pages/HomePage.tsx
import { useEffect, useMemo, useState } from 'react';
import { listItems, listDeletionRequests } from '../api';
import type { Item, DeletionRequest } from '../api/types';
import { listUsers, currentUser, type UserRow } from '../api/users';
import { fmt, paginate } from '../lib/utils';

type DeletionStatus = DeletionRequest['status'];

function locNameFromItem(i: Item): string {
  const raw = (i as any).location;
  if (!raw) return '—';
  if (typeof raw === 'string') return raw.trim() || '—';
  return raw.name || '—';
}

function itemStatusLabel(st?: string | null): string {
  switch (st) {
    case 'LIBRE': return 'Libre';
    case 'EN_USO': return 'En uso';
    case 'REPARACION': return 'En reparación';
    case 'BAJA': return 'De baja';
    default: return '—';
  }
}

// Navegación por pestañas: asume que AppShell define esta función global
function go(tabId: string) {
  (window as any).appGoToTab?.(tabId);
}

// Utilidad para descargar CSV simple
function downloadCSV(filename: string, rows: any[]) {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  const csvLines = [
    cols.join(','),
    ...rows.map((r) =>
      cols
        .map((c) => {
          const v = (r as any)[c] ?? '';
          const s = v.toString();
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(','),
    ),
  ];
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// helper para togglear chips
function toggleFilter(value: string, list: string[], setter: (xs: string[]) => void) {
  setter(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
}

export default function HomePage() {
  const me = currentUser();
  const isAdmin = me?.role === 'ADMIN';

  const [items, setItems] = useState<Item[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [deletions, setDeletions] = useState<DeletionRequest[]>([]);

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  // filtros
  const [text, setText] = useState('');                  // solo nombre / código
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [locFilter, setLocFilter] = useState<string[]>([]);
  const [ownerFilter, setOwnerFilter] = useState<string[]>([]);
  const [openFilter, setOpenFilter] = useState<'status' | 'loc' | 'owner' | null>(null);

  // paginación de la tabla de ítems
  const [page, setPage] = useState(1);

  async function loadAll() {
    try {
      setErr(null);
      setLoading(true);
      const [it, us, del] = await Promise.all([
        listItems(),
        listUsers(),
        listDeletionRequests(),
      ]);
      setItems(Array.isArray(it) ? it : []);
      setUsers(Array.isArray(us) ? us : []);
      setDeletions(Array.isArray(del) ? del : []);
      setUpdatedAt(new Date());
    } catch (e: any) {
      setErr(e?.message || 'No se pudo cargar el tablero');
      setItems([]);
      setUsers([]);
      setDeletions([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  // si cambian filtros o texto, regresamos a página 1
  useEffect(() => {
    setPage(1);
  }, [text, statusFilter, locFilter, ownerFilter]);

  // ========= KPIs =========
  const kpis = useMemo(() => {
    const totalItems = items.length;
    const totalLocations = new Set(items.map(locNameFromItem)).size;

    const statusCounts: Record<string, number> = {
      LIBRE: 0,
      EN_USO: 0,
      REPARACION: 0,
      BAJA: 0,
    };
    for (const i of items) {
      const st = (i as any).status as string | undefined;
      if (st && statusCounts[st] !== undefined) statusCounts[st]++;
    }

    const withEncargado = items.filter(
      (i) => !!(i as any).encargadoId || !!(i as any).encargado,
    ).length;
    const withoutEncargado = totalItems - withEncargado;

    const totalUsers = users.length;

    const delTotals = {
      all: deletions.length,
      by: { PENDING: 0, APPROVED: 0, REJECTED: 0 } as Record<DeletionStatus, number>,
    };
    for (const d of deletions) {
      delTotals.by[d.status]++;
    }

    return {
      totalItems,
      totalLocations,
      statusCounts,
      withEncargado,
      withoutEncargado,
      totalUsers,
      deletionsAll: delTotals.all,
      deletionsPending: delTotals.by.PENDING,
      deletionsApproved: delTotals.by.APPROVED,
      deletionsRejected: delTotals.by.REJECTED,
    };
  }, [items, users, deletions]);

  // opciones disponibles para filtros (según lo que exista en datos)
  const statusOptions = useMemo(() => {
    const s = new Set<string>();
    for (const i of items) {
      const st = (i as any).status as string | undefined;
      if (st) s.add(st);
    }
    return Array.from(s);
  }, [items]);

  const locationOptions = useMemo(() => {
    const s = new Set<string>();
    for (const i of items) {
      const loc = locNameFromItem(i);
      if (loc && loc !== '—') s.add(loc);
    }
    return Array.from(s).sort();
  }, [items]);

  const ownerOptions = useMemo(() => {
    const s = new Set<string>();
    for (const i of items) {
      const owner = (i as any).encargado?.username as string | undefined;
      if (owner) s.add(owner);
    }
    return Array.from(s).sort();
  }, [items]);

  // ========= Lista rápida de ítems con filtro + paginación =========
  const filteredItemsAll = useMemo(() => {
    const t = text.trim().toLowerCase();

    return items.filter((i) => {
      const name = ((i as any).name ?? '').toString().toLowerCase();
      const code = ((i as any).barcode ?? '').toString().toLowerCase();
      const loc = locNameFromItem(i);
      const st = ((i as any).status ?? '').toString();
      const enc = ((i as any).encargado?.username ?? '').toString();

      // texto solo afecta nombre/código
      if (t && !name.includes(t) && !code.includes(t)) return false;

      if (statusFilter.length > 0 && !statusFilter.includes(st)) return false;
      if (locFilter.length > 0 && !locFilter.includes(loc)) return false;
      if (ownerFilter.length > 0 && !ownerFilter.includes(enc)) return false;

      return true;
    });
  }, [items, text, statusFilter, locFilter, ownerFilter]);

  const { slice: pageItems, pages } = useMemo(
    () => paginate(filteredItemsAll, page, 10),      // 10 ítems por página
    [filteredItemsAll, page],
  );

  const totalFiltered = filteredItemsAll.length;

  // ========= Export =========
  function exportAllItems() {
    if (!items.length) return;
    const rows = items.map((i) => ({
      id: (i as any).id,
      nombre: (i as any).name,
      codigo: (i as any).barcode,
      ubicacion: locNameFromItem(i),
      estado: itemStatusLabel((i as any).status),
      encargado: (i as any).encargado?.username ?? '',
    }));
    downloadCSV('items_todos.csv', rows);
  }

  function exportFilteredItems() {
    if (!filteredItemsAll.length) return;
    const rows = filteredItemsAll.map((i) => ({
      id: (i as any).id,
      nombre: (i as any).name,
      codigo: (i as any).barcode,
      ubicacion: locNameFromItem(i),
      estado: itemStatusLabel((i as any).status),
      encargado: (i as any).encargado?.username ?? '',
    }));
    downloadCSV('items_filtrados.csv', rows);
  }

  // botón / menú de multi-select genérico
  function MultiFilter({
    label,
    options,
    selected,
    id,
  }: {
    label: string;
    options: string[];
    selected: string[];
    id: 'status' | 'loc' | 'owner';
  }) {
    const open = openFilter === id;
    const count = selected.length;
    const textLabel =
      count === 0 ? 'Todos' : count === 1 ? '1 seleccionado' : `${count} seleccionados`;

    return (
      <div style={{ position: 'relative' }}>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => setOpenFilter(open ? null : id)}
          style={{
            fontSize: 12,
            padding: '4px 10px',
            borderRadius: 999,
            border: '1px solid var(--border)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <span className="muted" style={{ fontSize: 11 }}>
            {label}:
          </span>
          <span>{textLabel}</span>
          <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden>
            <path
              d="M7 10l5 5 5-5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        {open && (
          <div
            style={{
              position: 'absolute',
              top: 'calc(100% + 4px)',
              left: 0,
              minWidth: 200,
              background: 'var(--panel, #020617)',
              borderRadius: 10,
              border: '1px solid rgba(148,163,184,0.7)',
              boxShadow: '0 18px 45px rgba(15,23,42,0.9)',
              zIndex: 40,
              overflow: 'hidden',
              padding: 4,
            }}
          >
            <div
              style={{
                maxHeight: 220,
                overflow: 'auto',
                padding: '2px 0',
                fontSize: 12,
              }}
            >
              {options.length === 0 && (
                <div
                  style={{
                    padding: '6px 10px',
                    color: 'var(--muted, #94a3b8)',
                  }}
                >
                  Sin opciones disponibles.
                </div>
              )}

              {id === 'status' &&
                options.map((opt) => {
                  const active = selected.includes(opt);
                  return (
                    <label
                      key={opt}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '4px 10px',
                        cursor: 'pointer',
                        background: active ? 'rgba(59,130,246,0.16)' : 'transparent',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => toggleFilter(opt, statusFilter, setStatusFilter)}
                        style={{ accentColor: 'var(--primary)' }}
                      />
                      <span>{itemStatusLabel(opt)}</span>
                    </label>
                  );
                })}

              {id === 'loc' &&
                options.map((opt) => {
                  const active = selected.includes(opt);
                  return (
                    <label
                      key={opt}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '4px 10px',
                        cursor: 'pointer',
                        background: active ? 'rgba(59,130,246,0.16)' : 'transparent',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => toggleFilter(opt, locFilter, setLocFilter)}
                        style={{ accentColor: 'var(--primary)' }}
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}

              {id === 'owner' &&
                options.map((opt) => {
                  const active = selected.includes(opt);
                  return (
                    <label
                      key={opt}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '4px 10px',
                        cursor: 'pointer',
                        background: active ? 'rgba(59,130,246,0.16)' : 'transparent',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => toggleFilter(opt, ownerFilter, setOwnerFilter)}
                        style={{ accentColor: 'var(--primary)' }}
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
            </div>

            {(selected.length > 0 || options.length > 0) && (
              <div
                style={{
                  borderTop: '1px solid rgba(148,163,184,0.4)',
                  padding: '4px 8px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ fontSize: 11, padding: '2px 6px' }}
                  onClick={() => {
                    if (id === 'status') setStatusFilter([]);
                    if (id === 'loc') setLocFilter([]);
                    if (id === 'owner') setOwnerFilter([]);
                  }}
                >
                  Limpiar
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ fontSize: 11, padding: '2px 8px' }}
                  onClick={() => setOpenFilter(null)}
                >
                  Listo
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <section className="panel --vfill ps">
      {/* HEAD */}
      <header style={{ marginBottom: 12 }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}
        >
          <div>
            <h1 className="title" style={{ margin: '0 0 4px' }}>INICIO</h1>
            <div className="muted">
              Resumen rápido del inventario, usuarios y solicitudes.
              {updatedAt && <span> · Actualizado: {updatedAt.toLocaleString()}</span>}
            </div>
          </div>

          <div className="row" style={{ gap: 8 }}>
            <button
              className="btn btn-outline"
              onClick={loadAll}
              disabled={loading}
            >
              {loading ? 'Cargando…' : 'Recargar datos'}
            </button>
          </div>
        </div>

        {err && (
          <div
            className="alert --danger --compact"
            style={{ marginTop: 8 }}
            role="status"
            aria-live="polite"
          >
            <span className="ico" aria-hidden>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
                <path
                  d="M9 9l6 6M15 9l-6 6"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <div className="body">
              <div className="title">No se pudo cargar el tablero</div>
              <div className="msg">{err}</div>
            </div>
          </div>
        )}
      </header>

      {/* KPIs PRINCIPALES */}
      <section className="kpis" style={{ marginTop: 4 }}>
        <div className="kpi kpi-blue" style={{ minHeight: 110 }}>
          <span className="kpi-ico" aria-hidden>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path
                d="M3 7l9-4 9 4v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7Z"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <path d="M3 9l9 4 9-4" stroke="currentColor" strokeWidth="1.6" />
            </svg>
          </span>
          <div className="kpi-label">Ítems registrados</div>
          <div className="kpi-value">{fmt(kpis.totalItems)}</div>
          <div className="kpi-sub">Elementos únicos en inventario</div>
        </div>

        <div className="kpi kpi-green" style={{ minHeight: 110 }}>
          <span className="kpi-ico -ok" aria-hidden>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path
                d="M4 12h4l3-6 3 12 3-6h3"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <div className="kpi-label">Ítems con encargado</div>
          <div className="kpi-value">{fmt(kpis.withEncargado)}</div>
          <div className="kpi-sub">
            Sin encargado: {fmt(kpis.withoutEncargado)}
          </div>
        </div>

        <div className="kpi kpi-gray" style={{ minHeight: 110 }}>
          <span className="kpi-ico" aria-hidden>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <circle cx="12" cy="9" r="2.5" stroke="currentColor" strokeWidth="1.6" />
            </svg>
          </span>
          <div className="kpi-label">Departamento</div>
          <div className="kpi-value">{fmt(kpis.totalLocations)}</div>
          <div className="kpi-sub">Almacenes / zonas usadas</div>
        </div>

        <div className="kpi kpi-blue" style={{ minHeight: 110 }}>
          <span className="kpi-ico" aria-hidden>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <rect
                x="3"
                y="5"
                width="18"
                height="14"
                rx="2.5"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <path
                d="M8 9h8M8 13h5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <div className="kpi-label">Usuarios</div>
          <div className="kpi-value">{fmt(kpis.totalUsers)}</div>
          <div className="kpi-sub">Administradores y operadores</div>
        </div>

        <div className="kpi kpi-orange" style={{ minHeight: 110 }}>
          <span className="kpi-ico" aria-hidden>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.6" />
              <path
                d="M12 7v4l2 2"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <div className="kpi-label">Solicitudes pendientes</div>
          <div className="kpi-value">{fmt(kpis.deletionsPending)}</div>
          <div className="kpi-sub">
            Total: {fmt(kpis.deletionsAll)} · Aprobadas: {fmt(kpis.deletionsApproved)} · Rechazadas:{' '}
            {fmt(kpis.deletionsRejected)}
          </div>
        </div>
      </section>

      {/* ACCESOS RÁPIDOS */}
      <section className="panel" style={{ marginTop: 14 }}>
        <h3 style={{ marginTop: 0, marginBottom: 10 }}>Accesos rápidos</h3>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 12,
          }}
        >
          {/* Inventario (todos) */}
          <article className="panel" style={{ padding: 14, display: 'grid', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span aria-hidden>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <rect
                    x="4"
                    y="5"
                    width="16"
                    height="14"
                    rx="2.5"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  />
                  <path d="M4 9h16" stroke="currentColor" strokeWidth="1.6" />
                </svg>
              </span>
              <strong>Inventario</strong>
            </div>
            <p className="muted" style={{ fontSize: 13, margin: 0 }}>
              Ver, crear y editar ítems, asignar ubicaciones y encargados.
            </p>
            <button
              className="btn btn-primary"
              style={{ marginTop: 6 }}
              onClick={() => go('items')}
            >
              Ir a ítems
            </button>
          </article>

          {/* Usuarios (solo admins) */}
          {isAdmin && (
            <article className="panel" style={{ padding: 14, display: 'grid', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span aria-hidden>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <circle cx="8" cy="9" r="3" stroke="currentColor" strokeWidth="1.6" />
                    <circle cx="16" cy="9" r="3" stroke="currentColor" strokeWidth="1.6" />
                    <path
                      d="M4 19c.4-2.4 2-4 4-4s3.6 1.6 4 4"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                    <path
                      d="M12 19c.4-2.4 2-4 4-4s3.6 1.6 4 4"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                <strong>Usuarios</strong>
              </div>
              <p className="muted" style={{ fontSize: 13, margin: 0 }}>
                Administrar cuentas, roles y accesos al sistema.
              </p>
              <button
                className="btn btn-outline"
                style={{ marginTop: 6 }}
                onClick={() => go('users')}
              >
                Ver usuarios
              </button>
            </article>
          )}

          {/* Solicitudes (solo admins) */}
          {isAdmin && (
            <article className="panel" style={{ padding: 14, display: 'grid', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span aria-hidden>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M5 5h14v6H5z"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M9 15h6M9 18h4"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                <strong>Solicitudes de eliminación</strong>
              </div>
              <p className="muted" style={{ fontSize: 13, margin: 0 }}>
                Revisar y aprobar/rechazar solicitudes de eliminación de ítems.
              </p>
              <button
                className="btn btn-outline"
                style={{ marginTop: 6 }}
                onClick={() => go('movs') /* tab de solicitudes */}
              >
                Ver solicitudes
              </button>
            </article>
          )}

          {/* Auditoría (solo admins) */}
          {isAdmin && (
            <article className="panel" style={{ padding: 14, display: 'grid', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span aria-hidden>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.6" />
                    <path
                      d="M12 8v4l2 2"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <strong>Auditoría</strong>
              </div>
              <p className="muted" style={{ fontSize: 13, margin: 0 }}>
                Ver el historial de cambios y quién hizo cada acción.
              </p>
              <button
                className="btn btn-outline"
                style={{ marginTop: 6 }}
                onClick={() => go('audits')}
              >
                Abrir auditoría
              </button>
            </article>
          )}
        </div>
      </section>

      {/* LISTA RÁPIDA DE ÍTEMS + EXPORT */}
      <section
        className="panel"
        style={{ marginTop: 14, display: 'grid', gridTemplateRows: 'auto auto auto 1fr auto', gap: 6 }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <h3 style={{ margin: 0 }}>Ítems recientes / búsqueda rápida</h3>
          <div className="row" style={{ gap: 8 }}>
            <button
              className="btn btn-outline"
              type="button"
              onClick={exportAllItems}
              disabled={!items.length}
            >
              Descargar todos (CSV)
            </button>
            <button
              className="btn btn-outline"
              type="button"
              onClick={exportFilteredItems}
              disabled={!filteredItemsAll.length}
            >
              Descargar filtrados (CSV)
            </button>
          </div>
        </div>

        {/* BUSCADOR TEXTO (solo nombre / código) */}
        <div className="page-toolbar" style={{ marginBottom: 4 }}>
          <div className="input-wrap" style={{ maxWidth: 420 }}>
            <span className="icon" aria-hidden>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.6" />
                <path
                  d="M21 21l-4.2-4.2"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <input
              className="input icon-left"
              placeholder="Buscar por nombre o código…"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>
          <span className="muted">
            Mostrando {fmt(pageItems.length)} de {fmt(items.length)} ítems (filtrados: {fmt(totalFiltered)})
          </span>
        </div>

        {/* FILTROS CON MINI-MENÚS */}
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <MultiFilter
            label="Estado"
            options={statusOptions}
            selected={statusFilter}
            id="status"
          />
          <MultiFilter
            label="Ubicación"
            options={locationOptions}
            selected={locFilter}
            id="loc"
          />
          <MultiFilter
            label="Encargado"
            options={ownerOptions}
            selected={ownerFilter}
            id="owner"
          />
        </div>

        {/* TABLA */}
        <div style={{ overflow: 'auto', marginTop: 4 }}>
          <table
            className="table tr-compact --cozy"
            style={{ minWidth: 880, tableLayout: 'fixed' }}
          >
            <colgroup>
              <col style={{ width: '28%' }} />
              <col style={{ width: '16%' }} />
              <col style={{ width: '18%' }} />
              <col style={{ width: '18%' }} />
              <col style={{ width: '20%' }} />
            </colgroup>
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Código</th>
                <th>Ubicación</th>
                <th>Estado</th>
                <th>Encargado</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="muted text-center"
                    style={{ padding: 18 }}
                  >
                    {items.length === 0
                      ? 'No hay ítems registrados todavía.'
                      : 'No hay ítems que coincidan con tu búsqueda/filtros.'}
                  </td>
                </tr>
              ) : (
                pageItems.map((i) => {
                  const loc = locNameFromItem(i);
                  const status = (i as any).status as string | undefined;
                  const encargado = (i as any).encargado?.username ?? '';
                  return (
                    <tr key={(i as any).id}>
                      <td
                        title={(i as any).name}
                        style={{
                          fontWeight: 600,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {(i as any).name}
                      </td>
                      <td
                        title={(i as any).barcode}
                        style={{
                          fontFamily:
                            'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace',
                        }}
                      >
                        {(i as any).barcode}
                      </td>
                      <td title={loc}>{loc}</td>
                      <td>
                        <span
                          className="badge"
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            borderRadius: 999,
                            padding: '2px 9px',
                          }}
                        >
                          {itemStatusLabel(status)}
                        </span>
                      </td>
                      <td title={encargado || 'Sin encargado'}>
                        {encargado || <span className="muted">Sin encargado</span>}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        <div className="pager">
          <button
            className="btn btn-ghost"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Anterior
          </button>
          <span className="muted">
            Página {page} de {pages}
          </span>
          <button
            className="btn btn-ghost"
            disabled={page >= pages}
            onClick={() => setPage((p) => p + 1)}
          >
            Siguiente
          </button>
        </div>

        {loading && <div className="skeleton" style={{ height: 90, marginTop: 8 }} />}
      </section>
    </section>
  );
}

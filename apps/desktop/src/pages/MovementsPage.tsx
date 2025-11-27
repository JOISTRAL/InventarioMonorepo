import { useEffect, useMemo, useRef, useState } from 'react';
import {
  getUser,
  listDeletionRequests,
  resolveDeletionRequest,
} from '../api';
import { paginate, fmt } from '../lib/utils';
import { useToast } from '../components/ui/Toasts';

type Status = 'PENDING' | 'APPROVED' | 'REJECTED';
type StatusFilter = 'ALL' | Status;

type Row = {
  id: string;
  status: Status;
  reason?: string | null;
  createdAt: string;
  resolvedAt?: string | null;

  item?: { id: string; name: string; barcode: string } | null;

  // AHORA: requestedBy es solo un string (username)
  requestedBy?: string | null;
  createdBy?: { username: string } | null;
  resolvedBy?: { username: string } | null;
};

export default function MovementsPage() {
  const { success, error: showError } = useToast();
  const currentUser = getUser();
  const isAdmin = currentUser?.role === 'ADMIN';

  const [rows, setRows] = useState<Row[]>([]);
  const [err, setErr] = useState<string | null>(null);

  // filtros y paginación
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [page, setPage] = useState(1);

  const searchRef = useRef<HTMLInputElement>(null);

  // estado para el modal de confirmación
  const [confirmRow, setConfirmRow] = useState<Row | null>(null);
  const [confirmAction, setConfirmAction] =
    useState<'APPROVE' | 'REJECT' | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  // atajo / para foco en buscador, Esc para limpiar filtros
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === 'Escape') {
        if (q || statusFilter !== 'ALL') clearFilters();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, statusFilter]);

  async function load() {
    try {
      setErr(null);
      const data = await listDeletionRequests();
      setRows(Array.isArray(data) ? (data as unknown as Row[]) : []);
    } catch (e: any) {
      setErr(e?.message || 'No se pudieron cargar las solicitudes');
      setRows([]);
    }
  }
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // contadores
  const totals = useMemo(() => {
    const all = rows.length;
    const by: Record<Status, number> = { PENDING: 0, APPROVED: 0, REJECTED: 0 };
    for (const r of rows) by[r.status]++;
    return { all, by };
  }, [rows]);

  // filtrado
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      const byStatus = statusFilter === 'ALL' || r.status === statusFilter;
      if (!byStatus) return false;
      if (!needle) return true;

      const requester =
        (r.requestedBy ?? '') || (r.createdBy?.username ?? '');
      const txt = [
        requester,
        r.item?.name ?? '',
        r.item?.barcode ?? '',
        r.reason ?? '',
        r.status,
      ]
        .join(' ')
        .toLowerCase();

      return txt.includes(needle);
    });
  }, [rows, q, statusFilter]);

  const { slice, pages } = useMemo(
    () => ({ ...paginate(filtered, page, 15), total: filtered.length }),
    [filtered, page],
  );

  const hasFilters = q.trim() !== '' || statusFilter !== 'ALL';
  function clearFilters() {
    setQ('');
    setStatusFilter('ALL');
    setPage(1);
  }

  function statusChip(status: Status) {
    const base: React.CSSProperties = {
      fontSize: 11,
      fontWeight: 600,
      borderRadius: 999,
      padding: '2px 9px',
      border: '1px solid transparent',
    };
    if (status === 'PENDING') {
      return (
        <span
          className="badge"
          style={{
            ...base,
            background: 'rgba(251, 191, 36, 0.18)',
            borderColor: 'rgba(251, 191, 36, 0.6)',
            color: '#fde68a',
          }}
        >
          Pendiente
        </span>
      );
    }
    if (status === 'APPROVED') {
      return (
        <span
          className="badge"
          style={{
            ...base,
            background: 'rgba(34, 197, 94, 0.18)',
            borderColor: 'rgba(34, 197, 94, 0.7)',
            color: '#bbf7d0',
          }}
        >
          Aprobada
        </span>
      );
    }
    return (
      <span
        className="badge"
        style={{
          ...base,
          background: 'rgba(239, 68, 68, 0.16)',
          borderColor: 'rgba(239, 68, 68, 0.7)',
          color: '#fecaca',
        }}
      >
        Rechazada
      </span>
    );
  }

  // abrir modal de confirmación
  function openConfirm(row: Row, approve: boolean) {
    if (!isAdmin) return;
    setConfirmRow(row);
    setConfirmAction(approve ? 'APPROVE' : 'REJECT');
    setConfirmLoading(false);
  }

  function closeConfirm() {
    setConfirmRow(null);
    setConfirmAction(null);
    setConfirmLoading(false);
  }

  // ejecutar la resolución desde el modal
  async function confirmResolve() {
    if (!confirmRow || !confirmAction) return;
    if (!isAdmin) return;

    const approve = confirmAction === 'APPROVE';
    const verb = approve ? 'aprobar' : 'rechazar';

    try {
      setConfirmLoading(true);
      await resolveDeletionRequest(confirmRow.id, approve);
      success(
        approve
          ? 'Solicitud aprobada y ítem eliminado'
          : 'Solicitud rechazada',
      );
      closeConfirm();
      await load();
    } catch (e: any) {
      showError(e?.message || `No se pudo ${verb} la solicitud`);
      setConfirmLoading(false);
    }
  }

  return (
    <section className="panel --vfill ps">
      {/* HEAD */}
      <div>
        <div
          className="row"
          style={{ justifyContent: 'space-between', marginBottom: 10 }}
        >
          <h1 className="title">SOLICITUDES DE ELIMINACIÓN</h1>

          {/* KPIs compactos */}
          <div className="kpis" style={{ maxWidth: 560 }}>
            <div className="kpi kpi-blue" style={{ minHeight: 80 }}>
              <span className="kpi-ico" aria-hidden>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M4 6h16M4 12h16M4 18h16"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              <div className="kpi-label">Total</div>
              <div className="kpi-value">{fmt(totals.all)}</div>
              <div className="kpi-sub">Solicitudes en historial</div>
            </div>

            <div className="kpi kpi-orange" style={{ minHeight: 80 }}>
              <span className="kpi-ico" aria-hidden>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                  <circle
                    cx="12"
                    cy="12"
                    r="8"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  />
                  <path
                    d="M12 7v4l2 2"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <div className="kpi-label">Pendientes</div>
              <div className="kpi-value">{fmt(totals.by.PENDING)}</div>
              <div className="kpi-sub">A la espera de revisión</div>
            </div>

            <div className="kpi kpi-green" style={{ minHeight: 80 }}>
              <span className="kpi-ico -ok" aria-hidden>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M5 13l4 4L19 7"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <div className="kpi-label">Aprobadas</div>
              <div className="kpi-value">{fmt(totals.by.APPROVED)}</div>
              <div className="kpi-sub">Ítems eliminados</div>
            </div>

            <div className="kpi kpi-gray" style={{ minHeight: 80 }}>
              <span className="kpi-ico" aria-hidden>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M7 7l10 10M7 17L17 7"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              <div className="kpi-label">Rechazadas</div>
              <div className="kpi-value">{fmt(totals.by.REJECTED)}</div>
              <div className="kpi-sub">No procedieron</div>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="page-toolbar" style={{ marginBottom: 12 }}>
          <div className="input-wrap">
            <span className="icon" aria-hidden>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <circle
                  cx="11"
                  cy="11"
                  r="6.5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                />
                <path
                  d="M21 21l-4.2-4.2"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <input
              ref={searchRef}
              className="input icon-left"
              placeholder="Buscar por usuario, ítem, código o motivo… (atajo: /)"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <select
            className="select"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as StatusFilter);
              setPage(1);
            }}
          >
            <option value="ALL">Todos los estados</option>
            <option value="PENDING">Pendientes</option>
            <option value="APPROVED">Aprobadas</option>
            <option value="REJECTED">Rechazadas</option>
          </select>

          {hasFilters && (
            <button
              className="btn btn-outline"
              onClick={clearFilters}
              title="Limpiar filtros (Esc)"
            >
              Limpiar
            </button>
          )}
        </div>

        {/* Chips de filtros activos */}
        {hasFilters && (
          <div className="row" style={{ gap: 8, margin: '0 2px 10px' }}>
            {q.trim() !== '' && (
              <button
                className="chip"
                onClick={() => {
                  setQ('');
                  setPage(1);
                }}
              >
                texto: “{q.trim()}” ✕
              </button>
            )}
            {statusFilter !== 'ALL' && (
              <button
                className="chip"
                onClick={() => {
                  setStatusFilter('ALL');
                  setPage(1);
                }}
              >
                estado: {statusFilter} ✕
              </button>
            )}
          </div>
        )}

        {err && (
          <div className="alert --danger --compact" style={{ marginTop: 6 }}>
            <span className="ico" aria-hidden>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <circle
                  cx="12"
                  cy="12"
                  r="9"
                  stroke="currentColor"
                  strokeWidth="1.8"
                />
                <path
                  d="M9 9l6 6M15 9l-6 6"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <div className="body">
              <div className="title">No se pudieron cargar las solicitudes</div>
              <div className="msg">{err}</div>
            </div>
          </div>
        )}
      </div>

      {/* TABLA */}
      <div className="panel panel--table" style={{ marginBottom: 12 }}>
        <div className="table-wrap">
          <div className="table-scroller --auto">
            <table
              className="table tr-compact --cozy"
              style={{ tableLayout: 'fixed', minWidth: 1020 }}
            >
              <colgroup>
                <col style={{ width: '18%' }} />
                <col style={{ width: '16%' }} />
                <col style={{ width: '16%' }} />
                <col style={{ width: '22%' }} />
                <col style={{ width: '14%' }} />
                <col style={{ width: '14%' }} />
              </colgroup>

              <thead>
                <tr>
                  <th>Fecha solicitud</th>
                  <th>Ítem</th>
                  <th>Código</th>
                  <th>Motivo</th>
                  <th>Solicitante</th>
                  <th>Estado / Acciones</th>
                </tr>
              </thead>

              <tbody>
                {slice.length > 0 ? (
                  slice.map((r) => {
                    const requester =
                      r.requestedBy ??
                      r.createdBy?.username ??
                      '—';
                    const created = new Date(r.createdAt).toLocaleString();

                    return (
                      <tr key={r.id}>
                        <td>
                          <span className="cell-date">
                            <svg
                              width="16"
                              height="16"
                              viewBox="0 0 24 24"
                              fill="none"
                              aria-hidden
                            >
                              <circle
                                cx="12"
                                cy="12"
                                r="8"
                                stroke="currentColor"
                                strokeWidth="1.6"
                              />
                              <path
                                d="M12 8v4l3 2"
                                stroke="currentColor"
                                strokeWidth="1.6"
                                strokeLinecap="round"
                              />
                            </svg>
                            {created}
                          </span>
                        </td>
                        <td title={r.item?.name ?? ''}>
                          {r.item?.name ?? '—'}
                        </td>
                        <td
                          title={r.item?.barcode ?? ''}
                          style={{
                            fontFamily:
                              'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace',
                          }}
                        >
                          {r.item?.barcode ?? '—'}
                        </td>
                        <td title={r.reason ?? ''}>
                          {r.reason || (
                            <span className="muted">Sin motivo</span>
                          )}
                        </td>
                        <td title={requester}>{requester}</td>
                        <td>
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 4,
                              alignItems: 'flex-start',
                            }}
                          >
                            {statusChip(r.status)}

                            {isAdmin && r.status === 'PENDING' && (
                              <div
                                className="row"
                                style={{
                                  gap: 6,
                                  flexWrap: 'wrap',
                                  marginTop: 4,
                                }}
                              >
                                <button
                                  type="button"
                                  className="chip"
                                  style={{ fontSize: 11 }}
                                  onClick={() => openConfirm(r, true)}
                                >
                                  Aprobar y eliminar
                                </button>
                                <button
                                  type="button"
                                  className="chip"
                                  style={{
                                    fontSize: 11,
                                    borderColor: 'rgba(248,113,113,0.7)',
                                    color: '#fecaca',
                                  }}
                                  onClick={() => openConfirm(r, false)}
                                >
                                  Rechazar
                                </button>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td
                      colSpan={6}
                      className="muted text-center"
                      style={{ padding: 18 }}
                    >
                      {hasFilters
                        ? 'No hay solicitudes con los filtros actuales.'
                        : 'Sin solicitudes de eliminación.'}
                      {hasFilters && (
                        <button
                          className="btn btn-outline"
                          style={{ marginLeft: 8 }}
                          onClick={clearFilters}
                        >
                          Quitar filtros
                        </button>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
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

      {/* MODAL DE CONFIRMACIÓN */}
      {isAdmin && confirmRow && confirmAction && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !confirmLoading) closeConfirm();
          }}
        >
          <div
            className="modal-card --elev itemdlg-v2 --compact"
            role="document"
            aria-labelledby="confirm-title"
          >
            {/* X */}
            <button
              type="button"
              aria-label="Cerrar"
              className="dlg-x"
              onClick={() => !confirmLoading && closeConfirm()}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M6 6l12 12M18 6l-12 12"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </button>

            <header className="dlg-head">
              <h2 id="confirm-title" className="dlg-title">
                {confirmAction === 'APPROVE'
                  ? 'Confirmar eliminación'
                  : 'Rechazar solicitud'}
              </h2>
              <div className="dlg-rule" />
            </header>

            <div className="dlg-body">
              <div className="info-block">
                <p style={{ marginBottom: 8 }}>
                  {confirmAction === 'APPROVE'
                    ? 'Vas a aprobar la solicitud y eliminar definitivamente el ítem del inventario.'
                    : 'Vas a rechazar la solicitud de eliminación. El ítem permanecerá en el inventario.'}
                </p>

                <ul
                  style={{
                    listStyle: 'none',
                    padding: 0,
                    margin: '4px 0 10px',
                    fontSize: 13,
                  }}
                >
                  <li>
                    <strong>Ítem:</strong>{' '}
                    {confirmRow.item?.name ?? '—'}
                  </li>
                  <li>
                    <strong>Código:</strong>{' '}
                    <code>{confirmRow.item?.barcode ?? '—'}</code>
                  </li>
                  <li>
                    <strong>Motivo:</strong>{' '}
                    {confirmRow.reason || 'Sin motivo'}
                  </li>
                </ul>

                <div className="hint">
                  Esta acción no se puede deshacer.
                </div>
              </div>
            </div>

            <footer className="dlg-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={closeConfirm}
                disabled={confirmLoading}
              >
                Cancelar
              </button>
              <button
                type="button"
                className={`btn btn-primary-gradient ${
                  confirmLoading ? 'is-loading' : ''
                }`}
                onClick={confirmResolve}
                disabled={confirmLoading}
              >
                {confirmAction === 'APPROVE'
                  ? 'Aprobar y eliminar'
                  : 'Rechazar solicitud'}
              </button>
            </footer>
          </div>
        </div>
      )}
    </section>
  );
}

// apps/desktop/src/pages/AuditLogsPage.tsx
import { useEffect, useMemo, useState } from 'react';
import { listAudits } from '../api';
import { paginate } from '../lib/utils';
import '../styles/PageSkin.css';

type Row = {
  id: string;
  action: string;
  entity: string;
  entityId?: string | undefined;
  diff?: any;
  user?: { username: string } | null;
  createdAt: string;
};

/* ============== Helpers ============== */
function pick<T = any>(obj: any, path: string, fallback?: T): T | undefined {
  try {
    return path
      .split('.')
      .reduce((a, k) => (a == null ? a : a[k]), obj) ?? fallback;
  } catch {
    return fallback;
  }
}
function qNum(x: any, d = 0) {
  const n = Number(x);
  return Number.isFinite(n) ? n : d;
}
function qStr(x: any, d = '—') {
  return (x ?? '').toString() || d;
}
function locNameFromDiff(d: any) {
  const loc = pick(d, 'to.location') ?? pick(d, 'from.location') ?? d.location;
  if (!loc) return '';
  if (typeof loc === 'string') return loc;
  return loc?.name || '';
}
function codeFrom(a: Row) {
  const d = a.diff || {};
  return (
    pick(d, 'item.barcode') ??
    pick(d, 'to.barcode') ??
    pick(d, 'from.barcode') ??
    a.entityId ??
    pick(d, 'item.sku') ??
    pick(d, 'to.sku') ??
    pick(d, 'from.sku') ??
    ''
  );
}
function nameFromDiff(d: any) {
  return (
    pick(d, 'item.name') ??
    pick(d, 'to.name') ??
    pick(d, 'from.name') ??
    d.name ??
    'ítem'
  );
}

/** Normaliza acciones viejas/ingles a claves internas */
function normalizeAction(raw: string): string {
  const s = raw.trim();
  const lower = s.toLowerCase();

  // Creación
  if (
    /^item[_ ]?create(d)?$/i.test(s) ||
    lower === 'creación de ítem'
  ) {
    return 'ITEM_CREATE';
  }

  // Actualización
  if (
    /^item[_ ]?update(d)?$/i.test(s) ||
    lower === 'actualización de ítem'
  ) {
    return 'ITEM_UPDATE';
  }

  // Eliminación directa
  if (
    /^item[_ ]?delete(d)?$/i.test(s) ||
    lower === 'eliminación de ítem'
  ) {
    return 'ITEM_DELETE';
  }

  // Movimientos de stock
  if (/^move[_ ]?in/i.test(s)) return 'MOVE_IN';
  if (/^move[_ ]?out/i.test(s)) return 'MOVE_OUT';
  if (/^move[_ ]?adjust/i.test(s)) return 'MOVE_ADJUST';

  // Solicitud de eliminación (varias formas)
  if (
    lower.startsWith('deletionrequest') ||
    lower.startsWith('deletion_request')
  ) {
    return 'DELETION_REQUEST_CREATE';
  }

  // Cambio de encargado
  if (lower.startsWith('item_set_encargado')) {
    return 'ITEM_SET_ENCARGADO';
  }

  // Si ya viene en formato bonito lo dejamos, pero lo usamos luego en labels
  return s;
}


/** Etiquetas bonitas para la columna "Acción" */
const ACTION_LABELS: Record<string, string> = {
  ITEM_CREATE: 'Creación de ítem',
  ITEM_UPDATE: 'Actualización de ítem',
  ITEM_DELETE: 'Eliminación de ítem',
  MOVE_IN: 'Entrada de stock',
  MOVE_OUT: 'Salida de stock',
  MOVE_ADJUST: 'Ajuste de stock',
  DELETION_REQUEST_CREATE: 'Solicitud de eliminación',
  ITEM_SET_ENCARGADO: 'Cambio de encargado',
};

function summarize(a: Row) {
  const d = a.diff || {};
  const nm = nameFromDiff(d);
  const code = codeFrom(a);
  const prevQty = qNum(pick(d, 'prevQty', pick(d, 'from.quantity', d.prevQty)));
  const newQty = qNum(pick(d, 'newQty', pick(d, 'to.quantity', d.newQty)));
  const movedQty = qNum(pick(d, 'movedQty', d.qty));
  const note = qStr(d.note, '');
  const loc = locNameFromDiff(d);

  const act = normalizeAction(a.action);

  switch (act) {
    case 'ITEM_CREATE': {
      const qty = qNum(pick(d, 'to.quantity', d.quantity));
      return (
        `Se creó “${nm}” (Código ${qStr(code)})` +
        (d.hasStock ? ` con stock ${qty}` : ' como unidad única') +
        (loc ? ` en “${loc}”` : '')
      );
    }
    case 'ITEM_SET_ENCARGADO': {
      const fromUser =
        pick(d, 'changes.encargado.from.username') ??
        pick(d, 'from.encargado.username') ??
        pick(d, 'from.encargado') ??
        '—';

      const toUser =
        pick(d, 'changes.encargado.to.username') ??
        pick(d, 'to.encargado.username') ??
        pick(d, 'to.encargado') ??
        '—';

      if (fromUser === '—' && toUser === '—') {
        return `Cambio de encargado de “${nm}”`;
      }
      return `Cambio de encargado de “${nm}”: ${fromUser} → ${toUser}`;
    }
    case 'ITEM_UPDATE': {
      const changes = pick(d, 'changes', {}) as Record<
        string,
        { from: any; to: any }
      >;
      const parts: string[] = [];
      if (changes?.name)
        parts.push(
          `nombre: “${qStr(changes.name.from)}” → “${qStr(
            changes.name.to
          )}”`
        );
      if (changes?.barcode)
        parts.push(
          `código: ${qStr(changes.barcode.from)} → ${qStr(
            changes.barcode.to
          )}`
        );
      if (changes?.quantity)
        parts.push(
          `stock: ${qNum(changes.quantity.from)} → ${qNum(
            changes.quantity.to
          )}`
        );
      if (changes?.location) {
        const fromLoc =
          typeof changes.location.from === 'string'
            ? changes.location.from
            : changes.location.from?.name ?? '—';
        const toLoc =
          typeof changes.location.to === 'string'
            ? changes.location.to
            : changes.location.to?.name ?? '—';
        parts.push(`ubicación: “${fromLoc}” → “${toLoc}”`);
      }
      if (changes?.hasStock)
        parts.push(
          `modo: ${
            changes.hasStock.from ? 'con stock' : 'unidad'
          } → ${changes.hasStock.to ? 'con stock' : 'unidad'}`
        );
      if (changes?.inUse)
        parts.push(
          `uso: ${changes.inUse.from ? 'en uso' : 'libre'} → ${
            changes.inUse.to ? 'en uso' : 'libre'
          }`
        );
      return parts.length
        ? `Actualización de ${parts.join(', ')}`
        : 'Actualización sin cambios visibles';
    }
    case 'ITEM_DELETE': {
      const qty = qNum(pick(d, 'from.quantity', d.quantity));
      return (
        `Se eliminó “${nm}” (Código ${qStr(code)})` +
        (Number.isFinite(qty) ? `, stock ${qty}` : '')
      );
    }
    case 'MOVE_IN':
      return (
        `Entrada de ${movedQty} a “${nm}” (Código ${qStr(
          code
        )}) — stock: ${prevQty} → ${newQty}` +
        (note ? ` — Nota: ${note}` : '')
      );
    case 'MOVE_OUT':
      return (
        `Salida de ${movedQty} de “${nm}” (Código ${qStr(
          code
        )}) — stock: ${prevQty} → ${newQty}` +
        (note ? ` — Nota: ${note}` : '')
      );
    case 'MOVE_ADJUST':
      return (
        `Ajuste de stock en “${nm}” (Código ${qStr(
          code
        )}): ${prevQty} → ${newQty}` + (note ? ` — Nota: ${note}` : '')
      );
    case 'DELETION_REQUEST_CREATE':
      return `Se creó una solicitud de eliminación para “${nm}” (Código ${qStr(
        code
      )})`;
    default: {
      const label = ACTION_LABELS[act] ?? act;
      return `Evento: ${label}`;
    }
  }
}

function isSameDayUTC(aISO: string, b: Date) {
  const a = new Date(aISO);
  return (
    a.getUTCFullYear() === b.getUTCFullYear() &&
    a.getUTCMonth() === b.getUTCMonth() &&
    a.getUTCDate() === b.getUTCDate()
  );
}

/* ============== Página de Auditoría ============== */
export default function AuditLogsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [page, setPage] = useState(1);

  const [q, setQ] = useState('');
  const [act, setAct] = useState<'ALL' | string>('ALL');

  useEffect(() => {
    (async () => {
      const data = await listAudits({ take: 500 });
      setRows(Array.isArray(data) ? (data as Row[]) : []);
    })();
  }, []);

  // Normaliza acciones y elimina duplicados (misma acción+entidad+ítem en el mismo segundo)
  const normRows = useMemo(() => {
    const seen = new Set<string>();
    const out: Row[] = [];

    for (const r of rows) {
      const normAction = normalizeAction(r.action);
      const bucket = Math.floor(new Date(r.createdAt).getTime() / 1000); // segundos
      const key = `${normAction}|${r.entity ?? ''}|${r.entityId ?? ''}|${bucket}`;

      if (seen.has(key)) continue;
      seen.add(key);

      out.push({ ...r, action: normAction });
    }
    return out;
  }, [rows]);

  const actions = useMemo(() => {
    const set = new Set(normRows.map((r) => r.action).filter(Boolean));
    return ['ALL', ...Array.from(set)];
  }, [normRows]);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return normRows.filter((r) => {
      const byAction = act === 'ALL' || r.action === act;
      if (!byAction) return false;
      if (!t) return true;
      const txt = [
        r.user?.username ?? '',
        r.entityId ?? '',
        r.action ?? '',
        summarize(r) ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return txt.includes(t);
    });
  }, [normRows, q, act]);

  const { slice, pages } = useMemo(
    () => paginate(filtered, page, 9),
    [filtered, page]
  );

  const total = normRows.length;
  const todayCount = useMemo(() => {
    const now = new Date();
    return normRows.filter((r) => isSameDayUTC(r.createdAt, now)).length;
  }, [normRows]);
  const todayPct = Math.max(
    0,
    Math.min(100, total > 0 ? Math.round((todayCount / total) * 100) : 0)
  );

  const hasFilters = q.trim() !== '' || act !== 'ALL';
  function clearFilters() {
    setQ('');
    setAct('ALL');
    setPage(1);
  }

  return (
    <section className="ps panel --vfill">
      {/* HEAD */}
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 className="title">AUDITORÍA</h1>
      </div>

      {/* KPIs */}
      <div className="kpis" style={{ marginBottom: 12 }}>
        <div className="kpi kpi-blue" role="figure" aria-label={`Eventos totales: ${total}`}>
          <span className="kpi-ico" aria-hidden>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
              <path d="M12 7v5l3 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <div className="kpi-label">Eventos totales</div>
          <div className="kpi-value">{total}</div>
          <div className="kpi-sub">En el historial</div>
        </div>

        <div className="kpi kpi-green" role="figure" aria-label={`Hoy: ${todayCount}`}>
          <span className="kpi-ico -ok" aria-hidden>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <rect x="3" y="5" width="18" height="16" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
              <path d="M3 9h18M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              <circle cx="12" cy="15" r="3" stroke="currentColor" strokeWidth="1.6" />
            </svg>
          </span>
          <div className="kpi-label">Hoy</div>
          <div className="kpi-value">{todayCount}</div>
          <div className="kpi-sub">Generados hoy · {todayPct}%</div>
          <div className="kpi-meter" aria-hidden>
            <span style={{ width: `${todayPct}%` }} />
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="page-toolbar" style={{ marginBottom: 12 }}>
        <div className="input-wrap" style={{ flex: 1 }}>
          <span className="icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.6" />
              <path d="M20 20l-3.2-3.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </span>
          <input
            className="input icon-left"
            placeholder="Buscar por usuario, código, resumen o acción…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <label className="field">
          <select
            className="select"
            value={act}
            onChange={(e) => {
              setAct(e.target.value);
              setPage(1);
            }}
          >
            {actions.map((a) => (
              <option key={a} value={a}>
                {a === 'ALL' ? 'Todas las acciones' : ACTION_LABELS[a] ?? a}
              </option>
            ))}
          </select>
        </label>

        {hasFilters && (
          <button className="btn btn-outline" onClick={clearFilters} title="Limpiar filtros">
            Limpiar
          </button>
        )}

        <span className="chip" title="Total de eventos">
          Total: {total}
        </span>
        <span className="chip" title="Resultados filtrados">
          Mostrando: {filtered.length}
        </span>
      </div>

      {/* Chips de filtros activos */}
      {hasFilters && (
        <div className="row" style={{ gap: 8, margin: '4px 2px 8px' }}>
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
          {act !== 'ALL' && (
            <button
              className="chip"
              onClick={() => {
                setAct('ALL');
                setPage(1);
              }}
            >
              acción: {ACTION_LABELS[act] ?? act} ✕
            </button>
          )}
        </div>
      )}

      {/* Tabla */}
      <div className="panel panel--table" style={{ marginBottom: 12 }}>
        <div className="table-wrap">
          <div className="table-scroller --auto">
            <table className="table tr-compact --cozy" style={{ tableLayout: 'fixed', minWidth: 980 }}>
              <colgroup>
                <col style={{ width: '18%' }} />
                <col style={{ width: '18%' }} />
                <col style={{ width: '16%' }} />
                <col style={{ width: '16%' }} />
                <col style={{ width: '32%' }} />
              </colgroup>

              <thead>
                <tr>
                  <th>
                    <span className="th-wrap">
                      Fecha
                      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden>
                        <path d="M7 10l5-5 5 5M7 14l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                      </svg>
                    </span>
                  </th>
                  <th>Usuario</th>
                  <th>Acción</th>
                  <th>Código</th>
                  <th>Resumen</th>
                </tr>
              </thead>

              <tbody>
                {slice.length > 0 ? (
                  slice.map((a) => {
                    const created = new Date(a.createdAt).toLocaleString();
                    const uname = a.user?.username ?? '—';
                    const initials = uname.slice(0, 2).toUpperCase();
                    const code = codeFrom(a);
                    const summary = summarize(a);
                    const label = ACTION_LABELS[a.action] ?? a.action;

                    return (
                      <tr key={a.id}>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <span className="cell-date" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
                              <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.6" />
                              <path d="M12 8v4l3 2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                            </svg>
                            {created}
                          </span>
                        </td>

                        <td title={uname}>
                          <div className="cell-user" style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                            <span
                              className="avatar"
                              aria-hidden
                              style={{
                                width: 28,
                                height: 28,
                                borderRadius: 999,
                                display: 'inline-grid',
                                placeItems: 'center',
                                fontWeight: 800,
                                fontSize: 12,
                                letterSpacing: '.02em',
                                background:
                                  'linear-gradient(180deg, color-mix(in oklab, var(--primary, #6aa2ff), #000 8%), var(--primary, #6aa2ff))',
                                color: '#fff',
                                boxShadow: '0 6px 16px rgba(106,162,255,.28)',
                                flex: '0 0 auto',
                              }}
                            >
                              {initials}
                            </span>
                            <span
                              className="user-text"
                              style={{
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                                fontWeight: 700,
                              }}
                            >
                              {uname}
                            </span>
                          </div>
                        </td>

                        <td style={{ whiteSpace: 'nowrap' }}>{label}</td>

                        <td
                          title={code}
                          style={{
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            fontFamily:
                              'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace',
                          }}
                        >
                          {code || '—'}
                        </td>

                        <td
                          title={summary}
                          style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                        >
                          {summary}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="muted text-center" style={{ padding: 24 }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
                          <path
                            d="M3 7a2 2 0 0 1 2-2h6l2 2h6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"
                            stroke="currentColor"
                            strokeWidth="1.6"
                          />
                          <path
                            d="M7 13h10M7 16h7"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                          />
                        </svg>
                        Sin registros.
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* FOOTER */}
      <div className="pager" style={{ paddingTop: 6 }}>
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
    </section>
  );
}

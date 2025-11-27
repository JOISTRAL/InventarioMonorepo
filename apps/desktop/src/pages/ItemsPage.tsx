// src/pages/ItemsPage.tsx
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  listItems,
  deleteItem as apiDeleteItem,
  requestDeletion,
  getUser,
  setItemEncargado,
  listUsers,            // ⬅️ seguimos usando para combo de encargado (solo admin)
} from '../api';
import ItemsTable from '../components/items/ItemsTable';
import Barcode from '../components/Barcode';
import ItemDialog from '../components/items/ItemDialog';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import LocationManager from '../components/LocationManager';
import { isLowStock } from '../lib/utils';
import type { Item } from '../api';
import { useToast } from '../components/ui/Toasts';
import '../styles/PageSkin.css';

type UserLite = { id: string; username: string };

// ⬅️ NUEVO: tipo para filtro de estado
type StatusFilter = 'ALL' | 'LIBRE' | 'EN_USO' | 'REPARACION' | 'BAJA';

export default function ItemsPage() {
  const currentUser = getUser();
  const isAdmin = currentUser?.role === 'ADMIN';
  const { success, error, info } = useToast();

  const [rows, setRows] = useState<Item[]>([]);
  const [userOptions, setUserOptions] = useState<UserLite[]>([]); // ⬅️ para combo de encargado (solo admin)
  const [editing, setEditing] = useState<Partial<Item> | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [err, setErr] = useState<string | null>(null);

  // UI: crear/editar
  const [locationsOpen, setLocationsOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  // UI: eliminar / solicitar
  const [confirmRow, setConfirmRow] = useState<Item | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteReason, setDeleteReason] = useState(''); // ⬅️ motivo para solicitud de eliminación

  // Filtros de texto y stock
  const [q, setQ] = useState('');
  const [onlyLow, setOnlyLow] = useState(false);

  // ⬅️ NUEVOS filtros avanzados
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [locationFilter, setLocationFilter] = useState<string>('ALL');
  const [encargadoFilter, setEncargadoFilter] = useState<string>('ALL');

  const searchRef = useRef<HTMLInputElement>(null);

  /* ===========================
     Carga de datos
     =========================== */
  useEffect(() => {
    (async () => {
      // 1) ÍTEMS – siempre, para todos los roles
      try {
        setErr(null);
        const data = await listItems();
        setRows(Array.isArray(data) ? data : []);
      } catch (e: any) {
        console.error('listItems error', e);
        setErr(e?.message || 'No se pudo cargar ítems');
        setRows([]);
      }

      // 2) USUARIOS – solo si es ADMIN (para el buscador de encargado)
      if (isAdmin) {
        try {
          const users = await listUsers(); // este endpoint es admin-only
          setUserOptions(
            (users || []).map((u: any) => ({
              id: u.id,
              username: u.username,
            }))
          );
        } catch (e) {
          console.warn('listUsers (solo para admin) error', e);
          // no rompemos la página si falla
        }
      }
    })();
  }, [reloadKey, isAdmin]);

  /* ===========================
     Atajos teclado
     =========================== */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === 'Escape' && (q || onlyLow || statusFilter !== 'ALL' || locationFilter !== 'ALL' || encargadoFilter !== 'ALL')) {
        setQ('');
        setOnlyLow(false);
        setStatusFilter('ALL');
        setLocationFilter('ALL');
        setEncargadoFilter('ALL');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [q, onlyLow, statusFilter, locationFilter, encargadoFilter]);

  /* ===========================
     Permisos de edición
     =========================== */
  function canEditItem(row: Item) {
    if (!currentUser) return false;
    if (currentUser.role === 'ADMIN') return true;
    // operador solo puede editar si es encargado de ese ítem
    if (row.encargadoId && row.encargadoId === currentUser.id) return true;
    return false;
  }

  /* ===========================
     Crear / editar
     =========================== */
  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(row: Item) {
    setEditing(row);
    setDialogOpen(true);
  }

  function onSaved() {
    setDialogOpen(false);
    setEditing(null);
    setReloadKey((k) => k + 1);
  }

  /* ===========================
     Eliminar / solicitar eliminación
     =========================== */
  function askDelete(row: Item) {
    setConfirmRow(row);
    setDeleteReason(''); // reset motivo
  }

  async function confirmDelete() {
    if (!confirmRow) return;
    setDeleting(true);
    const target = confirmRow;

    const snapshot = rows;
    if (isAdmin) setRows((prev) => prev.filter((r) => r.id !== target.id));

    try {
      if (isAdmin) {
        // ADMIN: elimina directamente
        await apiDeleteItem(target.id);
        success(`Ítem “${target.name}” eliminado`);
      } else {
        // OPERADOR: crea solicitud de eliminación con motivo
        await requestDeletion(target.id, deleteReason || undefined);
        info('Solicitud de eliminación enviada al administrador');
      }
      setConfirmRow(null);
      if (!isAdmin) setReloadKey((k) => k + 1);
    } catch {
      if (isAdmin) setRows(snapshot);
      error(
        isAdmin
          ? 'No se pudo eliminar el ítem'
          : 'No se pudo enviar la solicitud'
      );
    } finally {
      setDeleting(false);
    }
  }

  /* ===========================
     Cambiar encargado (solo ADMIN)
     =========================== */
  async function handleChangeEncargado(
    itemId: string,
    encargadoId: string | null
  ) {
    try {
      const updated = await setItemEncargado(itemId, encargadoId);
      setRows((prev) => prev.map((r) => (r.id === itemId ? updated : r)));
      success(encargadoId ? 'Encargado actualizado' : 'Encargado quitado');
    } catch (e: any) {
      console.error('setItemEncargado error', e);
      error(e?.message || 'No se pudo cambiar el encargado');
    }
  }

  /* ===========================
     KPIs & opciones de filtros
     =========================== */
  const totalQty = useMemo(
    () => rows.reduce((acc, i) => acc + (i.quantity ?? 0), 0),
    [rows]
  );

  const distinctLocations = useMemo(() => {
    const s = new Set(
      rows.map((r) => (r.location?.name ?? '').trim()).filter(Boolean)
    );
    return s.size;
  }, [rows]);

  const locationOptions = useMemo(() => {
    const map = new Map<string, string>();
    rows.forEach((r) => {
      if (r.location) {
        map.set(r.location.id, r.location.name);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [rows]);

  const encargadoOptionsFilter = useMemo(() => {
    const map = new Map<string, string>();
    rows.forEach((r) => {
      if (r.encargado) {
        map.set(r.encargado.id, r.encargado.username);
      }
    });
    return Array.from(map.entries()).map(([id, username]) => ({ id, username }));
  }, [rows]);

  const qNorm = q.trim().toLowerCase();

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      // texto: solo nombre y código
      const hayTexto =
        qNorm.length > 0
          ? (r.name ?? '').toLowerCase().includes(qNorm) ||
            (r.barcode ?? '').toLowerCase().includes(qNorm)
          : true;

      const pasaLow = onlyLow ? isLowStock(r.quantity ?? 0) : true;

      const pasaStatus =
        statusFilter === 'ALL' ? true : (r as any).status === statusFilter;

      const pasaLocation =
        locationFilter === 'ALL' ? true : r.locationId === locationFilter;

      const pasaEncargado =
        encargadoFilter === 'ALL' ? true : r.encargadoId === encargadoFilter;

      return hayTexto && pasaLow && pasaStatus && pasaLocation && pasaEncargado;
    });
  }, [rows, qNorm, onlyLow, statusFilter, locationFilter, encargadoFilter]);

  const showBarcode = !!(editing?.id && editing?.barcode);

  /* ===========================
     Exportar resultados filtrados
     =========================== */
  function downloadBlob(data: Blob, filename: string) {
    const url = URL.createObjectURL(data);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function exportCsv() {
    if (!filtered.length) {
      info('No hay registros para exportar');
      return;
    }
    const headers = [
      'Nombre',
      'Código',
      'Estado',
      'Departamento',
      'Encargado',
      'Cantidad',
      'CreadoEn',
    ];

    const rowsCsv = filtered.map((r) => {
      const estado = (r as any).status ?? '';
      const depto = r.location?.name ?? '';
      const encargado = r.encargado?.username ?? '';
      const values = [
        r.name ?? '',
        r.barcode ?? '',
        estado,
        depto,
        encargado,
        String(r.quantity ?? ''),
        r.createdAt ? new Date(r.createdAt as any).toISOString() : '',
      ];
      // escapa comas y comillas
      return values
        .map((v) => {
          const s = String(v);
          if (s.includes('"') || s.includes(',') || s.includes('\n')) {
            return `"${s.replace(/"/g, '""')}"`;
          }
          return s;
        })
        .join(',');
    });

    const csv = [headers.join(','), ...rowsCsv].join('\n');
    const blob = new Blob([csv], {
      type: 'text/csv;charset=utf-8;',
    });
    const date = new Date().toISOString().slice(0, 10);
    downloadBlob(blob, `inventario_${date}.csv`);
  }

  function exportJson() {
    if (!filtered.length) {
      info('No hay registros para exportar');
      return;
    }
    const blob = new Blob([JSON.stringify(filtered, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const date = new Date().toISOString().slice(0, 10);
    downloadBlob(blob, `inventario_${date}.json`);
  }

  /* ===========================
     RENDER
     =========================== */
  return (
    <section className="ps panel --vfill">
      {/* Error global */}
      {err && (
        <section className="panel" aria-live="polite">
          <div className="alert --danger --compact">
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
              <div className="title">No se pudo cargar ítems</div>
              <div className="msg">{err}</div>
            </div>
          </div>
        </section>
      )}

      {/* HEAD */}
      <div
        className="row"
        style={{ justifyContent: 'space-between', alignItems: 'center' }}
      >
        <h1 className="title">INVENTARIO</h1>
        <div className="row" style={{ gap: 8 }}>
          {isAdmin && (
            <button
              className="btn"
              onClick={() => setLocationsOpen(true)}
              title="Gestionar ubicaciones"
              aria-label="Abrir gestor de ubicaciones"
            >
              <span className="btn-ico" aria-hidden>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  />
                  <path
                    d="M12 9v4M12 14.5v.01"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              <span className="btn-label">Departamento</span>
            </button>
          )}
          <button
            className="btn"
            onClick={exportCsv}
            title="Exportar resultados a CSV"
          >
            <span className="btn-label">Exportar CSV</span>
          </button>
          <button
            className="btn"
            onClick={exportJson}
            title="Exportar resultados a JSON"
          >
            <span className="btn-label">Exportar JSON</span>
          </button>
          <button
            className="btn btn-primary btn-new"
            onClick={openCreate}
            title="Nuevo ítem (atajo: N)"
            aria-label="Crear nuevo ítem"
          >
            <span className="btn-ico" aria-hidden>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 5v14M5 12h14"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span className="btn-label">Nuevo</span>
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="kpis" style={{ marginBottom: 12 }}>
        <div
          className="kpi kpi-blue"
          role="figure"
          aria-label={`Registros: ${rows.length}`}
        >
          <span className="kpi-ico" aria-hidden>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path
                d="M3 7l9-4 9 4v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7Z"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <path
                d="M3 9l9 4 9-4"
                stroke="currentColor"
                strokeWidth="1.6"
              />
            </svg>
          </span>
          <div className="kpi-label">Registros</div>
          <div className="kpi-value">{rows.length}</div>
          <div className="kpi-sub">En catálogo</div>
        </div>

        <div
          className="kpi kpi-green"
          role="figure"
          aria-label={`Unidades: ${totalQty}`}
        >
          <span className="kpi-ico -ok" aria-hidden>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <circle
                cx="12"
                cy="12"
                r="8"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <path
                d="M8 12h8"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <div className="kpi-label">Unidades</div>
          <div className="kpi-value">{totalQty}</div>
          <div className="kpi-sub">Existencias totales</div>
        </div>

        <div
          className="kpi kpi-gray"
          role="figure"
          aria-label={`Departamento: ${distinctLocations}`}
        >
          <span className="kpi-ico" aria-hidden>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <circle
                cx="12"
                cy="9"
                r="2.2"
                stroke="currentColor"
                strokeWidth="1.6"
              />
            </svg>
          </span>
          <div className="kpi-label">Departamento</div>
          <div className="kpi-value">{distinctLocations}</div>
          <div className="kpi-sub">Distintas</div>
        </div>
      </div>

      {/* Toolbar de filtros */}
      <div className="page-toolbar" style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <div className="input-wrap" style={{ flex: 1, minWidth: 220 }}>
          <span className="icon" aria-hidden="true">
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
            placeholder="Buscar por nombre o código (barcode)… (atajo: /)"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
            }}
            aria-label="Buscar ítems"
          />
        </div>

        {/* Filtro estado */}
        <select
          className="select"
          style={{ width: 150 }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
        >
          <option value="ALL">Estado: cualquiera</option>
          <option value="LIBRE">Libre</option>
          <option value="EN_USO">En uso</option>
          <option value="REPARACION">En reparación</option>
          <option value="BAJA">De baja</option>
        </select>

        {/* Filtro departamento */}
        <select
          className="select"
          style={{ width: 170 }}
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
        >
          <option value="ALL">Departamento: todos</option>
          {locationOptions.map((loc) => (
            <option key={loc.id} value={loc.id}>
              {loc.name}
            </option>
          ))}
        </select>

        {/* Filtro encargado */}
        <select
          className="select"
          style={{ width: 170 }}
          value={encargadoFilter}
          onChange={(e) => setEncargadoFilter(e.target.value)}
        >
          <option value="ALL">Encargado: todos</option>
          {encargadoOptionsFilter.map((u) => (
            <option key={u.id} value={u.id}>
              {u.username}
            </option>
          ))}
        </select>

        <div
          className="muted"
          style={{ marginLeft: 'auto' }}
          aria-live="polite"
        >
          {q || onlyLow || statusFilter !== 'ALL' || locationFilter !== 'ALL' || encargadoFilter !== 'ALL'
            ? `Coincidencias: ${filtered.length}`
            : `Mostrando ${rows.length}`}
        </div>
      </div>

      {/* Tabla */}
      <div style={{ marginTop: 12 }}>
        <ItemsTable
          rows={filtered}
          onEdit={openEdit}
          onDelete={(id) => {
            const row = rows.find((r) => r.id === id);
            if (row) askDelete(row);
          }}
          onReload={() => setReloadKey((k) => k + 1)}
          perPage={5}
          currentUser={currentUser}
          canEditItem={canEditItem}
          onChangeEncargado={isAdmin ? handleChangeEncargado : undefined}
          userOptions={isAdmin ? userOptions : undefined}
        />
      </div>

      {/* Panel código de barras */}
      {showBarcode && (
        <section className="panel">
          <h3 style={{ marginTop: 0 }}>Código de barras</h3>
          <Barcode code={editing!.barcode!} />
          <div className="muted" style={{ fontSize: 12 }}>
            Vista previa del código EAN-13 “{editing!.barcode}”.
          </div>
        </section>
      )}

      {/* Modal de crear/editar item */}
      <ItemDialog
        open={dialogOpen}
        initial={editing}
        onClose={() => {
          setDialogOpen(false);
          setEditing(null);
        }}
        onSaved={onSaved}
      />

      {/* Modal eliminar / solicitar eliminación */}
      <ConfirmDialog
        open={!!confirmRow}
        title={isAdmin ? 'Eliminar ítem' : 'Solicitar eliminación'}
        description={
          confirmRow
            ? isAdmin
              ? `¿Seguro que deseas eliminar “${confirmRow.name}” (Código ${confirmRow.barcode})? Esta acción no se puede deshacer.`
              : `Se enviará una solicitud para eliminar “${confirmRow.name}” (Código ${confirmRow.barcode}) al administrador.`
            : ''
        }
        confirmText={isAdmin ? 'Eliminar' : 'Solicitar'}
        cancelText="Cancelar"
        tone={isAdmin ? 'danger' : 'default'}
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => !deleting && setConfirmRow(null)}
      >
        {!isAdmin && confirmRow && (
          <div className="form" style={{ marginTop: 12 }}>
            <label
              className="muted"
              style={{ display: 'block', marginBottom: 6 }}
            >
              Motivo de la eliminación (opcional)
            </label>
            <textarea
              className="input"
              style={{ minHeight: 70, fontSize: 13, resize: 'vertical' }}
              placeholder="Ej. Objeto dañado, extraviado, reemplazado, etc."
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
            />
          </div>
        )}
      </ConfirmDialog>

      <LocationManager
        open={locationsOpen}
        onClose={() => setLocationsOpen(false)}
        onChanged={() => setReloadKey((k) => k + 1)}
      />
    </section>
  );
}

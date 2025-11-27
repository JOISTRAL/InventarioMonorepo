import { useMemo, useState } from 'react';
import { paginate } from '../../lib/utils';
import { updateItem, type Item } from '../../api';
import ConfirmDialog from '../ui/ConfirmDialog';
import Barcode, { downloadBarcodeSVG } from '../Barcode';
import { useToast } from '../ui/Toasts';

type UserOption = { id: string; username: string };

type Props = {
  rows: Item[];
  onEdit: (row: Item) => void;
  onDelete: (id: string) => void;
  perPage?: number;
  onReload: () => void;

  currentUser?: { id: string; role: 'ADMIN' | 'OPERADOR' } | null;
  canEditItem?: (row: Item) => boolean;
  onChangeEncargado?: (itemId: string, encargadoId: string | null) => void;
  userOptions?: UserOption[];
};

// Estados que manejamos en el front
// Estados que manejamos en el front
export type ItemStatus = 'LIBRE' | 'EN_USO' | 'REPARACION' | 'BAJA';

const STATUS_META: Record<ItemStatus, {
  label: string;
  bg: string;
  border: string;
  text: string;
}> = {
  LIBRE: {
    label: 'Libre',
    bg: 'rgba(22,163,74,0.18)',
    border: 'rgba(34,197,94,0.8)',
    text: '#bbf7d0',
  },
  EN_USO: {
    label: 'En uso',
    bg: 'rgba(37,99,235,0.22)',
    border: 'rgba(59,130,246,0.9)',
    text: '#dbeafe',
  },
  REPARACION: {
    label: 'En reparación',
    bg: 'rgba(234,179,8,0.18)',
    border: 'rgba(234,179,8,0.9)',
    text: '#fef9c3',
  },
  BAJA: {
    label: 'De baja',
    bg: 'rgba(148,163,184,0.22)',
    border: 'rgba(148,163,184,0.9)',
    text: '#e5e7eb',
  },
};

export default function ItemsTable({
  rows,
  onEdit,
  onDelete,
  perPage = 20,
  onReload,
  currentUser,
  canEditItem,
  onChangeEncargado,
  userOptions,
}: Props) {
  const { success, warn, error } = useToast();

  const isAdmin = currentUser?.role === 'ADMIN';
  const users = userOptions ?? [];

  // ---- permisos por defecto ----
  function fallbackCanEdit(row: Item) {
    if (!currentUser) return false;
    if (currentUser.role === 'ADMIN') return true;
    if (row.encargadoId && row.encargadoId === currentUser.id) return true;
    return false;
  }
  const canEdit = canEditItem ?? fallbackCanEdit;

  // ==== estado: mini buscador de encargado ====
  const [editingEncRowId, setEditingEncRowId] = useState<string | null>(null);
  const [encSearch, setEncSearch] = useState('');
  const [selectedEncId, setSelectedEncId] = useState<string | null>(null);

  const filteredUsers = useMemo(() => {
    const q = encSearch.trim().toLowerCase();
    if (!q) return users.slice(0, 5);
    return users.filter(u => u.username.toLowerCase().includes(q)).slice(0, 5);
  }, [encSearch, users]);

  function startEditEncargado(row: Item) {
    if (!isAdmin || !onChangeEncargado) return;
    setEditingEncRowId(row.id);
    setEncSearch(row.encargado?.username ?? '');
    setSelectedEncId(row.encargadoId ?? null);
  }

  function cancelEditEncargado() {
    setEditingEncRowId(null);
    setEncSearch('');
    setSelectedEncId(null);
  }

  function selectUser(option: UserOption) {
    setEncSearch(option.username);
    setSelectedEncId(option.id);
  }

  // ==== estado: modal de confirmación de encargado ====
  type EncTarget = { id: string | null; label: string };

  const [confirmEncOpen, setConfirmEncOpen] = useState(false);
  const [confirmEncLoading, setConfirmEncLoading] = useState(false);
  const [confirmEncItem, setConfirmEncItem] = useState<Item | null>(null);
  const [confirmEncTarget, setConfirmEncTarget] = useState<EncTarget | null>(null);

  function prepareEncargadoChange(row: Item) {
    const trimmed = encSearch.trim();

    let encargadoId: string | null = null;
    let userLabel = 'sin encargado';

    if (trimmed !== '') {
      const selected = selectedEncId
        ? users.find(u => u.id === selectedEncId)
        : users.find(u => u.username.toLowerCase() === trimmed.toLowerCase());

      if (!selected) {
        warn('Selecciona un usuario válido de la lista.');
        return;
      }
      encargadoId = selected.id;
      userLabel = selected.username;
    }

    setConfirmEncItem(row);
    setConfirmEncTarget({ id: encargadoId, label: userLabel });
    setConfirmEncOpen(true);
  }

  async function confirmEncargadoChange() {
    if (!onChangeEncargado || !confirmEncItem || !confirmEncTarget) {
      setConfirmEncOpen(false);
      return;
    }
    setConfirmEncLoading(true);
    try {
      await onChangeEncargado(confirmEncItem.id, confirmEncTarget.id);
      cancelEditEncargado();
    } finally {
      setConfirmEncLoading(false);
      setConfirmEncOpen(false);
    }
  }

  // ====== cambio de estado (LIBRE / EN_USO / REPARACION / BAJA) ======

  // ====== paginación ======
  const [page, setPage] = useState(1);
  const { slice, pages } = useMemo(
    () => paginate(rows, page, perPage),
    [rows, page, perPage]
  );

  // abre/cierra el menú de estado por fila
  const [statusOpenRowId, setStatusOpenRowId] = useState<string | null>(null);

  // ================= RENDER =================
  return (
    <>
      {/* TARJETA DE TABLA */}
      <section className="panel panel--table" style={{ marginBottom: 0, padding: 0 }}>
        <div className="table-wrap">
          <div className="table-scroller --auto">
            <table
              className="table tr-compact --cozy"
              style={{ tableLayout: 'fixed', minWidth: 1090 }}
            >
              <colgroup>
                <col style={{ width: 320 }} />
                <col style={{ width: '20%' }} />
                <col style={{ width: 150 }} />
                <col style={{ width: '18%' }} />
                <col style={{ width: 180 }} />
                <col style={{ width: 150 }} />
              </colgroup>

              <thead>
                <tr>
                  <th>
                    <span className="th-wrap">
                      Código
                      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden>
                        <path
                          d="M7 10l5-5 5 5M7 14l5 5 5-5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                        />
                      </svg>
                    </span>
                  </th>
                  <th>
                    <span className="th-wrap">
                      Nombre
                      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden>
                        <path
                          d="M7 10l5-5 5 5M7 14l5 5 5-5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                        />
                      </svg>
                    </span>
                  </th>
                  <th className="text-right">
                    <span className="th-wrap">
                      Estado
                      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden>
                        <path
                          d="M7 10l5-5 5 5M7 14l5 5 5-5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                        />
                      </svg>
                    </span>
                  </th>
                  <th>
                    <span className="th-wrap">
                      Departamento
                      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden>
                        <path
                          d="M7 10l5-5 5 5M7 14l5 5 5-5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                        />
                      </svg>
                    </span>
                  </th>
                  <th>
                    <span className="th-wrap">
                      Encargado
                      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden>
                        <path
                          d="M7 10l5-5 5 5M7 14l5 5 5-5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                        />
                      </svg>
                    </span>
                  </th>
                  <th>
                    <span className="th-wrap">
                      Acciones
                      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden>
                        <path
                          d="M7 10l5-5 5 5M7 14l5 5 5-5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                        />
                      </svg>
                    </span>
                  </th>
                </tr>
              </thead>

              <tbody>
                {slice.map((r, idx) => {
                  const isLastRow = idx === slice.length - 1;

                  const locName = r.location?.name ?? '—';
                  const isEditingEnc = editingEncRowId === r.id;

                  const hasEnc = !!r.encargado;
                  const encName = r.encargado?.username ?? 'Sin encargado';
                  const encInitial = hasEnc
                    ? (r.encargado!.username[0] ?? '?').toUpperCase()
                    : '–';


                  return (
                    <tr key={r.id}>
                      {/* Código */}
                      <td style={{ verticalAlign: 'middle' }}>
                        <div style={{ width: 200 }}>
                          <Barcode code={r.barcode} height={36} />
                        </div>
                      </td>

                      {/* Nombre */}
                      <td
                        style={{
                          verticalAlign: 'middle',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          fontWeight: 700,
                        }}
                      >
                        {r.name}
                      </td>

                  {/* Estado (dropdown custom oscuro) */}
                  <td className="text-right" style={{ verticalAlign: 'middle' }}>
                    {(() => {
                      const stKey = (r.status ?? 'LIBRE') as ItemStatus;
                      const meta = STATUS_META[stKey] ?? STATUS_META.LIBRE;
                      const allStatuses = Object.keys(STATUS_META) as ItemStatus[];
                      const canChange = canEdit(r);
                      const statusOpen = statusOpenRowId === r.id;

                      // si es la última fila, abrimos el menú hacia arriba
                      const openUpwards = isLastRow;

                      async function handleChangeStatus(next: ItemStatus) {
                        if (!canChange || next === stKey) {
                          setStatusOpenRowId(null);
                          return;
                        }
                        try {
                          await updateItem(r.id, { status: next });
                          success('Estado actualizado');
                          onReload();
                        } catch (e: any) {
                          error(e?.message || 'No se pudo actualizar el estado');
                        } finally {
                          setStatusOpenRowId(null);
                        }
                      }

                      return (
                        <div
                          style={{
                            position: 'relative',
                            display: 'inline-block',
                          }}
                        >
                          {/* “píldora” principal */}
                          <button
                            type="button"
                            disabled={!canChange}
                            onClick={() =>
                              canChange && setStatusOpenRowId(statusOpen ? null : r.id)
                            }
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                              borderRadius: 999,
                              padding: '4px 10px',
                              border: `1px solid ${meta.border}`,
                              backgroundColor: meta.bg,
                              color: meta.text,
                              fontSize: 12,
                              fontWeight: 500,
                              cursor: canChange ? 'pointer' : 'default',
                              opacity: canChange ? 1 : 0.6,
                              minWidth: 120,
                            }}
                          >
                            <span>{meta.label}</span>
                            <span
                              aria-hidden
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                                <path
                                  d="M7 10l5 5 5-5"
                                  stroke="currentColor"
                                  strokeWidth="1.6"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                            </span>
                          </button>

                          {/* menú desplegable oscuro */}
                          {statusOpen && (
                            <div
                              style={{
                                position: 'absolute',
                                ...(openUpwards
                                  ? { bottom: 'calc(100% + 4px)', top: 'auto' }  // abre hacia arriba
                                  : { top: 'calc(100% + 4px)', bottom: 'auto' }), // abre hacia abajo
                                right: 0,
                                minWidth: 170,
                                background: 'var(--panel, #020617)',
                                borderRadius: 10,
                                border: '1px solid rgba(148,163,184,0.7)',
                                boxShadow: '0 18px 45px rgba(15,23,42,0.9)',
                                zIndex: 200,
                                overflow: 'hidden',
                                maxHeight: 200,
                              }}
                            >
                              {allStatuses.map(key => {
                                const m = STATUS_META[key];
                                const active = key === stKey;
                                return (
                                  <button
                                    key={key}
                                    type="button"
                                    onClick={() => handleChangeStatus(key)}
                                    style={{
                                      width: '100%',
                                      textAlign: 'left',
                                      padding: '6px 10px',
                                      fontSize: 12,
                                      border: 'none',
                                      background: active
                                        ? 'rgba(59,130,246,0.22)'
                                        : 'transparent',
                                      color: '#e5e7eb',
                                      cursor: 'pointer',
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                    }}
                                  >
                                    <span>{m.label}</span>
                                    {active && (
                                      <span
                                        style={{
                                          fontSize: 10,
                                          opacity: 0.75,
                                        }}
                                      >
                                        Actual
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </td>

                      {/* Ubicación */}
                      <td
                        style={{
                          verticalAlign: 'middle',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {locName}
                      </td>

                      {/* Encargado con mini buscador */}
                      <td
                        style={{
                          verticalAlign: 'middle',
                          position: 'relative',
                          padding: '8px 10px',
                        }}
                      >
                        {isAdmin && onChangeEncargado ? (
                          <div style={{ position: 'relative', maxWidth: 230 }}>
                            {isEditingEnc ? (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                <input
                                  className="input"
                                  style={{
                                    padding: '6px 8px',
                                    fontSize: 12,
                                    borderRadius: 999,
                                    border: '1px solid rgba(148,163,184,0.6)',
                                    background: 'var(--panel, #020617)',
                                    width: '100%',
                                  }}
                                  placeholder="Buscar usuario…"
                                  value={encSearch}
                                  onChange={(e) => {
                                    const v = e.target.value;
                                    setEncSearch(v);
                                    const m = users.find(
                                      u => u.username.toLowerCase() === v.toLowerCase()
                                    );
                                    setSelectedEncId(m ? m.id : null);
                                  }}
                                  autoFocus
                                />

                                {/* Dropdown */}
                                {filteredUsers.length > 0 ? (
                                  <ul
                                    style={{
                                      position: 'absolute',
                                      top: '100%',
                                      left: 0,
                                      right: 0,
                                      background: 'var(--panel, #020617)',
                                      border: '1px solid rgba(148,163,184,0.45)',
                                      borderRadius: 12,
                                      marginTop: 4,
                                      listStyle: 'none',
                                      padding: 4,
                                      maxHeight: 200,
                                      overflowY: 'auto',
                                      zIndex: 50,
                                      boxShadow: '0 18px 45px rgba(15,23,42,0.9)',
                                    }}
                                  >
                                    {filteredUsers.map(u => (
                                      <li
                                        key={u.id}
                                        style={{
                                          padding: '6px 8px',
                                          cursor: 'pointer',
                                          fontSize: 12,
                                          borderRadius: 8,
                                          display: 'flex',
                                          justifyContent: 'space-between',
                                          alignItems: 'center',
                                          background:
                                            selectedEncId === u.id
                                              ? 'rgba(59,130,246,0.25)'
                                              : 'transparent',
                                        }}
                                        onClick={() => selectUser(u)}
                                      >
                                        <span>{u.username}</span>
                                        <span
                                          className="muted"
                                          style={{ marginLeft: 8, fontSize: 10 }}
                                        >
                                          {u.id}
                                        </span>
                                      </li>
                                    ))}
                                  </ul>
                                ) : (
                                  <div
                                    className="muted"
                                    style={{ fontSize: 11, marginTop: 2 }}
                                  >
                                    Sin coincidencias
                                  </div>
                                )}

                                {/* Botones guardar / cancelar */}
                                <div
                                  className="row"
                                  style={{
                                    gap: 6,
                                    marginTop: 6,
                                    justifyContent: 'flex-end',
                                  }}
                                >
                                  <button
                                    type="button"
                                    className="chip"
                                    style={{ fontSize: 11 }}
                                    onClick={() => prepareEncargadoChange(r)}
                                  >
                                    Guardar
                                  </button>
                                  <button
                                    type="button"
                                    className="chip"
                                    style={{ fontSize: 11 }}
                                    onClick={cancelEditEncargado}
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => startEditEncargado(r)}
                                style={{
                                  border: 'none',
                                  background: 'none',
                                  padding: 0,
                                  cursor: 'pointer',
                                }}
                              >
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 8,
                                    borderRadius: 999,
                                    padding: '3px 10px',
                                    fontSize: 12,
                                    border: hasEnc
                                      ? '1px solid rgba(34,197,94,0.6)'
                                      : '1px dashed rgba(148,163,184,0.6)',
                                    background: hasEnc
                                      ? 'rgba(22,163,74,0.16)'
                                      : 'rgba(15,23,42,0.8)',
                                    color: hasEnc ? '#bbf7d0' : '#cbd5f5',
                                    maxWidth: 220,
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  <span
                                    style={{
                                      width: 18,
                                      height: 18,
                                      borderRadius: '999px',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      fontSize: 10,
                                      fontWeight: 700,
                                      background: hasEnc
                                        ? 'rgba(34,197,94,0.9)'
                                        : 'rgba(148,163,184,0.45)',
                                      color: 'white',
                                      flexShrink: 0,
                                    }}
                                  >
                                    {encInitial}
                                  </span>
                                  <span
                                    style={{
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                    }}
                                  >
                                    {hasEnc ? encName : 'Asignar encargado'}
                                  </span>
                                </span>
                              </button>
                            )}
                          </div>
                        ) : (
                          <span
                            className="muted"
                            style={{ fontSize: 12, whiteSpace: 'nowrap' }}
                          >
                            {encName}
                          </span>
                        )}
                      </td>

                      {/* Acciones */}
                      <td className="text-center" style={{ verticalAlign: 'middle' }}>
                        <div
                          className="row"
                          style={{ justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}
                        >
                          {canEdit(r) && (
                            <>
                              <button
                                className="icon-btn"
                                title="Editar"
                                aria-label="Editar"
                                onClick={() => onEdit(r)}
                              >
                                <svg
                                  width="16"
                                  height="16"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  aria-hidden
                                >
                                  <path
                                    d="M4 16.5V20h3.5L18 9.5 14.5 6 4 16.5z"
                                    stroke="currentColor"
                                    strokeWidth="1.6"
                                  />
                                  <path
                                    d="M13 7l4 4"
                                    stroke="currentColor"
                                    strokeWidth="1.6"
                                  />
                                </svg>
                              </button>

                              <button
                                className="icon-btn danger"
                                title="Eliminar o solicitar eliminación"
                                aria-label="Eliminar"
                                onClick={() => onDelete(r.id)}
                              >
                                <svg
                                  width="16"
                                  height="16"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  aria-hidden
                                >
                                  <path
                                    d="M6 7h12M9 7V5h6v2M8 7l1 12h6l1-12"
                                    stroke="currentColor"
                                    strokeWidth="1.6"
                                    strokeLinecap="round"
                                  />
                                </svg>
                              </button>
                            </>
                          )}

                          {/* Descargar código */}
                          <button
                            title="Descargar código"
                            aria-label="Descargar código de barras"
                            className="icon-btn"
                            onClick={(e) => {
                              e.preventDefault();
                              const tr = (e.currentTarget as HTMLElement).closest('tr');
                              const svg = tr?.querySelector(
                                'svg[data-barcode="svg"]'
                              ) as SVGSVGElement | null;
                              if (svg)
                                downloadBarcodeSVG(svg, {
                                  filename: `barcode_${r.barcode}.png`,
                                  scale: 3,
                                });
                            }}
                          >
                            <svg
                              width="16"
                              height="16"
                              viewBox="0 0 24 24"
                              fill="none"
                              aria-hidden
                            >
                              <path
                                d="M12 4v10M8 10l4 4 4-4"
                                stroke="currentColor"
                                strokeWidth="1.6"
                                strokeLinecap="round"
                              />
                              <path
                                d="M5 18h14"
                                stroke="currentColor"
                                strokeWidth="1.6"
                                strokeLinecap="round"
                              />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {slice.length === 0 && (
                  <tr>
                    <td colSpan={6} className="muted text-center" style={{ padding: 24 }}>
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
      </section>

      {/* PAGER */}
      <div className="pager">
        <button
          className="btn btn-ghost"
          disabled={page <= 1}
          onClick={() => setPage(p => p - 1)}
        >
          Anterior
        </button>
        <span className="muted">
          Página {page} de {pages}
        </span>
        <button
          className="btn btn-ghost"
          disabled={page >= pages}
          onClick={() => setPage(p => p + 1)}
        >
          Siguiente
        </button>
      </div>

      {/* MODAL de confirmación de encargado */}
      <ConfirmDialog
        open={confirmEncOpen}
        title="Confirmar encargado"
        description={
          confirmEncItem && confirmEncTarget
            ? confirmEncTarget.id
              ? `Se asignará “${confirmEncTarget.label}” como encargado de “${confirmEncItem.name}”.`
              : `Se quitará el encargado actual de “${confirmEncItem.name}”.`
            : ''
        }
        confirmText={confirmEncTarget?.id ? 'Asignar' : 'Quitar'}
        cancelText="Cancelar"
        tone="default"
        loading={confirmEncLoading}
        onConfirm={confirmEncargadoChange}
        onCancel={() => !confirmEncLoading && setConfirmEncOpen(false)}
      />
    </>
  );
}

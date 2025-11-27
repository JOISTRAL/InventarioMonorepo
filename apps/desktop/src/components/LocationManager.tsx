// src/components/LocationManager.tsx
import { useEffect, useState, useMemo } from 'react';
import { getUser } from '../api';
import {
  createLocation,
  deleteLocation,
  listLocations,
  renameLocation,
  type Location,
} from './../api';
import { paginate } from '../lib/utils';
import { useToast } from './ui/Toasts';

export default function LocationManager({
  open,
  onClose,
  onChanged, // callback para refrescar ItemsPage
}: {
  open: boolean;
  onClose: () => void;
  onChanged?: () => void;
}) {
  const isAdmin = getUser()?.role === 'ADMIN';

  const { success, error } = useToast();
  const [rows, setRows] = useState<Location[]>([]);
  const [loading, setLoading] = useState(false);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  // paginación (6 por página)
  const [page, setPage] = useState(1);
  const perPage = 6;

  async function reload() {
    try {
      setLoading(true);
      const data = await listLocations();
      setRows(Array.isArray(data) ? data : []);
      setPage(1); // siempre volvemos a la primera página al recargar
    } catch (e: any) {
      error(e?.message || 'No se pudieron cargar ubicaciones');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (open && isAdmin) reload();
  }, [open, isAdmin]);

  const { slice, pages } = useMemo(
    () => paginate(rows, page, perPage),
    [rows, page, perPage],
  );

  // Si borras/añades y la página se queda fuera de rango, la ajustamos
  useEffect(() => {
    if (page > pages && pages > 0) setPage(pages);
  }, [page, pages]);

  async function add() {
    const name = newName.trim();
    if (!name) return;
    try {
      await createLocation(name);
      setNewName('');
      success('Ubicación creada');
      await reload();
      onChanged?.();
    } catch {
      error('No se pudo crear la ubicación');
    }
  }

  function startEdit(row: Location) {
    setEditingId(row.id);
    setEditName(row.name);
  }

  async function saveEdit() {
    if (!editingId) return;
    const name = editName.trim();
    if (!name) return;
    try {
      await renameLocation(editingId, name);
      setEditingId(null);
      setEditName('');
      success('Ubicación actualizada');
      await reload();
      onChanged?.();
    } catch {
      error('No se pudo actualizar la ubicación');
    }
  }

  async function remove(id: string) {
    if (!confirm('¿Eliminar esta ubicación? Los ítems asociados quedarán sin ubicación.')) return;
    try {
      await deleteLocation(id);
      success('Ubicación eliminada');
      await reload();
      onChanged?.();
    } catch {
      error('No se pudo eliminar la ubicación');
    }
  }

  if (!open || !isAdmin) return null;

  return (
    <div className="modal-backdrop">
      <section
        className="panel modal"
        role="dialog"
        aria-modal="true"
        aria-label="Gestión de ubicaciones"
      >
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0 }}>Departamento</h2>
          <button className="btn btn-ghost" onClick={onClose} aria-label="Cerrar">
            ✕
          </button>
        </div>

        {/* Alta rápida */}
        <div className="row" style={{ gap: 8, marginTop: 12 }}>
          <input
            className="input"
            placeholder="Nombre de la ubicación (p. ej. Almacén A, Pasillo 3, Estante B)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') add();
            }}
            aria-label="Nueva ubicación"
          />
          <button className="btn btn-primary" onClick={add}>
            Agregar
          </button>
        </div>

        {/* Tabla simple */}
        <div className="panel" style={{ marginTop: 12 }}>
          {loading ? (
            <div className="muted">Cargando…</div>
          ) : rows.length === 0 ? (
            <div className="muted">Sin ubicaciones aún.</div>
          ) : (
            <>
              <section className="panel" style={{ marginBottom: 8 }}>
                <div className="table-wrap">
                  <div className="table-scroller --auto">
                    <table
                      className="table tr-compact --cozy"
                      style={{ tableLayout: 'fixed', maxWidth: 980 }}
                    >
                      <thead>
                        <tr>
                          <th style={{ width: '60%' }}>Nombre</th>
                          <th>Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {slice.map((r) => (
                          <tr key={r.id}>
                            <td>
                              {editingId === r.id ? (
                                <input
                                  className="input"
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') saveEdit();
                                    if (e.key === 'Escape') {
                                      setEditingId(null);
                                      setEditName('');
                                    }
                                  }}
                                  aria-label="Editar nombre de ubicación"
                                  autoFocus
                                />
                              ) : (
                                r.name
                              )}
                            </td>
                            <td style={{ display: 'flex', gap: 8 }}>
                              {editingId === r.id ? (
                                <>
                                  <button className="btn btn-primary" onClick={saveEdit}>
                                    Guardar
                                  </button>
                                  <button
                                    className="btn"
                                    onClick={() => {
                                      setEditingId(null);
                                      setEditName('');
                                    }}
                                  >
                                    Cancelar
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button className="btn" onClick={() => startEdit(r)}>
                                    Renombrar
                                  </button>
                                  <button
                                    className="btn btn-danger"
                                    onClick={() => remove(r.id)}
                                  >
                                    Eliminar
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>

              {/* Paginador */}
              <div className="pager" style={{ justifyContent: 'flex-end' }}>
                <button
                  className="btn btn-ghost"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Anterior
                </button>
                <span className="muted">Página {page} de {pages}</span>
                <button
                  className="btn btn-ghost"
                  disabled={page >= pages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Siguiente
                </button>
              </div>
            </>
          )}
        </div>

        <div className="muted" style={{ fontSize: 12 }}>
          Consejo: nombra ubicaciones con un patrón corto y consistente (p. ej. “A1”, “A2”, “B1”
          o “Pasillo 1 / Estante 3”).
        </div>
      </section>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { createItem, updateItem, listLocations, requestDeletion } from '../../api';
import type { Item, Location } from '../../api';

export default function ItemForm({
  initial,
  onSaved,
}: {
  initial?: Partial<Item> | null;
  onSaved: () => void;
}) {
  // --------- estado básico ---------
  const [name, setName] = useState<string>('');
  const [locationId, setLocationId] = useState<string>('');
  const [locations, setLocations] = useState<Location[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isEdit = !!initial?.id;

  // Normalizar cuando cambie el ítem inicial
  useEffect(() => {
    setName(initial?.name ?? '');
    setLocationId(initial?.locationId ?? '');
  }, [initial]);

  // Cargar ubicaciones
  useEffect(() => {
    (async () => {
      try {
        const ls = await listLocations();
        setLocations(Array.isArray(ls) ? ls : []);
      } catch {
        setLocations([]);
      }
    })();
  }, []);

  // --------- Guardar ---------
  async function save() {
    setError(null);

    if (!locationId) {
      setError('Selecciona una ubicación');
      return;
    }

    try {
      setLoading(true);

      if (isEdit) {
        // 👉 en edición SOLO cambiamos la ubicación
        await updateItem(initial!.id!, { locationId });
      } else {
        if (!name.trim()) {
          setError('Escribe el nombre del ítem');
          setLoading(false);
          return;
        }
        // 👉 el backend ya pone status=LIBRE, etc.
        await createItem({
          name: name.trim(),
          locationId,
        });
      }

      onSaved();
    } catch (e: any) {
      setError(e?.message || 'No se pudo guardar el ítem');
    } finally {
      setLoading(false);
    }
  }

  // --------- Solicitar eliminación ---------
  async function requestDelete() {
    if (!initial?.id) return;
    const reason = prompt('Motivo de la solicitud de eliminación (opcional):') || undefined;
    try {
      setLoading(true);
      await requestDeletion(initial.id, reason);
      onSaved();
    } catch (e: any) {
      setError(e?.message || 'No se pudo enviar la solicitud');
    } finally {
      setLoading(false);
    }
  }

  // --------- Render ---------
  return (
    <section className="panel">
      <h2>{isEdit ? 'Editar ítem' : 'Nuevo ítem'}</h2>

      <div className="form" style={{ gridTemplateColumns: '1fr' }}>
        {/* Nombre */}
        {isEdit ? (
          <div className="field">
            <span className="label">Nombre</span>
            <div style={{ fontWeight: 700 }}>{initial?.name ?? '—'}</div>
            <div className="muted" style={{ marginTop: 2 }}>
              Nombre y código no se pueden editar.
            </div>
          </div>
        ) : (
          <label className="field">
            <span className="label">Nombre</span>
            <input
              className="input"
              placeholder="Nombre del ítem"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        )}

        {/* Ubicación */}
        <label className="field">
          <span className="label">Departamento</span>
          <div style={{ position: 'relative' }}>
            <select
              className="input input-select"
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              style={{
                appearance: 'none',
                WebkitAppearance: 'none',
                MozAppearance: 'none',
                paddingRight: 32,
              }}
            >
              <option value="">— Selecciona una ubicación —</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>

            {/* Flecha del select */}
            <span
              aria-hidden
              style={{
                position: 'absolute',
                right: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                pointerEvents: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: 0.85,
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path
                  d="M7 10l5 5 5-5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </div>
        </label>

        {/* Info de barcode en edición */}
        {isEdit && (
          <div className="muted">
            Código de barras: <code>{initial?.barcode ?? '—'}</code> (solo lectura)
          </div>
        )}

        {/* Acciones */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-primary" onClick={save} disabled={loading}>
            {isEdit ? 'Guardar cambios' : 'Crear'}
          </button>

          {isEdit && (
            <button className="btn btn-ghost" onClick={requestDelete} disabled={loading}>
              Solicitar eliminación
            </button>
          )}
        </div>

        {error && (
          <div className="error" style={{ marginTop: 8 }}>
            {error}
          </div>
        )}
      </div>
    </section>
  );
}

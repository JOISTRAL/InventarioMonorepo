// src/components/items/ItemDialog.tsx
import { useEffect, useRef, useState } from 'react';
import { createItem, updateItem, listLocations } from '../../api';
import type { Item, Location } from '../../api';
import { useToast } from '../ui/Toasts';

type Props = {
  open: boolean;
  initial: Partial<Item> | null;
  onClose: () => void;
  onSaved: () => void;
};

export default function ItemDialog({ open, initial, onClose, onSaved }: Props) {
  const isEdit = !!initial?.id;
  const { success, error, warn } = useToast();

  const [name, setName] = useState<string>(initial?.name ?? '');
  const [locationId, setLocationId] = useState<string>(initial?.locationId ?? '');
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(false);

  const nameRef = useRef<HTMLInputElement>(null);

  // Sincroniza campos al abrir
  useEffect(() => {
    if (!open) return;
    setName(initial?.name ?? '');
    setLocationId(initial?.locationId ?? '');
    setTimeout(() => nameRef.current?.focus(), 30);
  }, [open, initial]);

  // Cargar ubicaciones activas
  useEffect(() => {
    if (!open) return;
    (async () => {
      try {
        const ls = await listLocations();
        setLocations(Array.isArray(ls) ? ls : []);
      } catch {
        error('No se pudieron cargar ubicaciones');
      }
    })();
  }, [open, error]);

  // Atajos de teclado
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (!loading) onClose();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'enter') {
        e.preventDefault();
        if (!loading) save();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, loading]); // deps mínimas

  async function save() {
    if (!locationId) {
      warn('Selecciona una ubicación');
      return;
    }

    setLoading(true);
    try {
      if (isEdit) {
        // En edición SOLO cambiamos ubicación
        await updateItem(initial!.id!, { locationId });
        success('Ítem actualizado correctamente');
      } else {
        if (!name.trim()) {
          warn('Escribe el nombre del ítem');
          setLoading(false);
          return;
        }

        // Backend nuevo: solo name + locationId
        await createItem({
          name: name.trim(),
          locationId,
        });
        success('Ítem creado (código de barras generado automáticamente)');
      }
      onClose();
      onSaved();
    } catch (e: any) {
      const msg = (e?.message || '').toLowerCase();
      if (msg.includes('ubicación')) error('Ubicación inválida o inactiva');
      else error('No se pudo guardar el ítem');
    } finally {
      setLoading(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div
        className="modal-card --elev itemdlg-v2 --compact"
        role="document"
        aria-labelledby="dlg-title"
      >
        {/* Close */}
        <button
          type="button"
          aria-label="Cerrar"
          className="dlg-x"
          onClick={() => !loading && onClose()}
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

        {/* Title */}
        <header className="dlg-head">
          <h2 id="dlg-title" className="dlg-title">
            {isEdit ? 'Editar ítem' : 'Nuevo ítem'}
          </h2>
          <div className="dlg-rule" />
        </header>

        {/* Body */}
        <div className="dlg-body">
          {isEdit ? (
            <div className="info-block">
              <div
                className="muted"
                style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 8 }}
              >
                <span>Nombre:</span>
                <strong>{initial?.name}</strong>
                <span>Código de barras:</span>
                <code>{initial?.barcode}</code>
              </div>
              <div className="hint">Nombre y código no se pueden editar.</div>
            </div>
          ) : (
            <>
              <label className="field">
                <span className="label">Nombre del ítem</span>
                <input
                  ref={nameRef}
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej: Mesa de trabajo"
                />
              </label>

              <div className="hint">
                El código EAN-13 se generará automáticamente al guardar.
              </div>
            </>
          )}

          {/* Ubicación */}
          <label className="field">
            <span className="label">Ubicación</span>
            <select
              className="input status-select"
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              style={{
                backgroundColor: 'var(--panel, #020617)',
                color: 'var(--fg, #e5e7eb)',
              }}
            >
              <option value="">— Selecciona una ubicación —</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Footer */}
        <footer className="dlg-actions">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onClose}
            disabled={loading}
          >
            Cancelar
          </button>
          <button
            type="button"
            className={`btn btn-primary-gradient ${loading ? 'is-loading' : ''}`}
            onClick={() => !loading && save()}
            disabled={loading}
          >
            <span className="btn-ico" aria-hidden>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path
                  d="M20 6L9 17l-5-5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            {isEdit ? 'Guardar cambios' : 'Crear'}
          </button>
        </footer>
      </div>
    </div>
  );
}

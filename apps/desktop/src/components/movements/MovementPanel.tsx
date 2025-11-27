import { useEffect, useRef, useState } from 'react';
import { postMovement, scanByBarcode, type Item } from '../../api';
import Barcode from '../Barcode';
import ConfirmDialog from '../ui/ConfirmDialog';
import { useToast } from '../ui/Toasts';

export default function MovementPanel({ onDone }: { onDone: () => void }) {
  const { success, warn, error: toastError } = useToast();

  const [code, setCode] = useState('');
  const [item, setItem] = useState<Item | null>(null);

  const [qty, setQty] = useState<number>(1);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loadingFind, setLoadingFind] = useState(false);
  const [loadingMove, setLoadingMove] = useState<'IN'|'OUT'|'ADJUST'|null>(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, setPending] = useState<{ type: 'IN'|'OUT'|'ADJUST'; qty: number } | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { inputRef.current?.focus(); }, []);

  async function findByCode() {
    const raw = code.trim();
    if (!raw) { setError('Ingresa un código de barras (EAN-13)'); setItem(null); return; }
    setError(null); setInfo(null); setLoadingFind(true);
    try {
      const i = await scanByBarcode(raw);
      setItem(i);
      if (!qty || qty < 1) setQty(1);
    } catch (e: any) {
      setItem(null);
      setError(e.message || 'No se encontró el código');
    } finally {
      setLoadingFind(false);
    }
  }

  function onInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') { e.preventDefault(); findByCode(); }
  }

  // Abrir modal con validaciones previas
  function askMove(type: 'IN'|'OUT'|'ADJUST') {
    if (!item) return;
    if (!item.hasStock) { warn('Este ítem no maneja stock.'); return; }

    const currentQty = item.quantity ?? 0;
    const parsed = Number.isFinite(qty) ? Math.max(1, Math.floor(qty)) : 1;

    if (type === 'OUT') {
      if (currentQty <= 0) { warn('El stock está en 0. No puedes retirar.'); return; }
      if (parsed > currentQty) { warn(`No puedes retirar ${parsed}. Stock disponible: ${currentQty}.`); return; }
    }
    if (type === 'ADJUST') {
      if (parsed < 0) { warn('El ajuste no puede ser negativo'); return; }
      if (parsed === currentQty) { warn('El stock ya coincide con el valor solicitado'); return; }
    }
    setPending({ type, qty: parsed });
    setConfirmOpen(true);
  }

  async function doMove() {
    if (!item || !pending || !item.hasStock) return;

    setConfirmOpen(false);
    setLoadingMove(pending.type); setError(null); setInfo(null);
    try {
      await postMovement({
        itemId: item.id,
        type: pending.type,
        qty: pending.qty,
        note: note || undefined,
      });

      if (pending.type !== 'ADJUST') setQty(1);
      setNote('');

      success(
        pending.type === 'IN' ? 'Entrada registrada' :
        pending.type === 'OUT' ? 'Salida registrada'  :
        'Ajuste aplicado'
      );

      await findByCode(); // refresca el stock mostrado
      onDone();           // refresca tablas externas
    } catch (e:any) {
      setError(e.message || 'No se pudo registrar el movimiento');
      toastError('No se pudo registrar el movimiento');
    } finally {
      setLoadingMove(null);
      setPending(null);
    }
  }

  const confirmTitle =
    pending?.type === 'IN' ? 'Confirmar entrada' :
    pending?.type === 'OUT' ? 'Confirmar salida' : 'Confirmar ajuste';

  const confirmDesc = (() => {
    if (!item || !pending) return '';
    const now = item.quantity ?? 0;
    if (pending.type === 'ADJUST') {
      return `Ajustar stock de “${item.name}” (Código ${item.barcode})
Actual: ${now} → Nuevo: ${pending.qty}${note ? `\nNota: ${note}` : ''}`;
    }
    const after = pending.type === 'IN' ? now + pending.qty : now - pending.qty;
    return `${pending.type === 'IN' ? 'Entrada' : 'Salida'} de ${pending.qty} a “${item.name}” (Código ${item.barcode})
Stock: ${now} → ${after}${note ? `\nNota: ${note}` : ''}`;
  })();

  return (
    <section>
      {/* Buscar BARCODE */}
      <div style={{ gridTemplateColumns:'1fr auto', alignItems:'center', display:'grid', gap:8 }}>
        <input
          ref={inputRef}
          className="input"
          placeholder="Escribe o escanea el código de barras (EAN-13) y presiona Enter"
          aria-label="Código de barras"
          value={code}
          onChange={e=>setCode(e.target.value)}
          onKeyDown={onInputKeyDown}
        />
        <button className="btn btn-primary" onClick={findByCode} disabled={loadingFind}>
          {loadingFind ? 'Buscando…' : 'Buscar'}
        </button>
      </div>

      {/* Resultado */}
      {item ? (
        <div style={{ marginTop:12, display:'grid', gap:12 }}>

          <div style={{ maxWidth: 280 }}>
            <Barcode code={item.barcode} />
          </div>

          {/* Cantidad / Nota (solo si maneja stock) */}
          {item.hasStock ? (
            <>
              <div className="form" style={{ gridTemplateColumns:'1fr 2fr', alignItems:'center' }}>
                <div>
                  <label className="muted" style={{display:'block', marginBottom:6}}>
                    Cantidad <span className="kbd">IN/OUT = delta · AJUSTE = stock final</span>
                  </label>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    aria-label="Cantidad"
                    value={qty}
                    onChange={e=>{
                      const n = parseInt(e.target.value || '1', 10);
                      setQty(Number.isFinite(n) && n > 0 ? n : 1);
                    }}
                  />
                </div>

                <div>
                  <label className="muted" style={{display:'block', marginBottom:6}}>Nota (opcional)</label>
                  <input
                    className="input"
                    placeholder="Ej. devolución, préstamo, corrección, etc."
                    aria-label="Nota"
                    value={note}
                    onChange={e=>setNote(e.target.value)}
                  />
                </div>
              </div>

              {/* Acciones (+/−/=) */}
              <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
                <button className={`btn btn-primary ${loadingMove==='IN'?'is-loading':''}`}
                        disabled={!item || !!loadingMove}
                        onClick={()=>askMove('IN')}>
                  Entrada (+)
                </button>
                <button className={`btn btn-primary ${loadingMove==='OUT'?'is-loading':''}`}
                        disabled={!item || !!loadingMove}
                        onClick={()=>askMove('OUT')}>
                  Salida (−)
                </button>
                <button className={`btn btn-primary ${loadingMove==='ADJUST'?'is-loading':''}`}
                        disabled={!item || !!loadingMove}
                        onClick={()=>askMove('ADJUST')}>
                  Ajuste (=)
                </button>
              </div>
            </>
          ) : (
            <div className="alert --info --compact">
              Este ítem no maneja stock. Su estado (En uso / Libre) se cambia desde el listado de ítems.
            </div>
          )}
        </div>
      ) : (
        <p className="muted" style={{ marginTop:8 }}>
          Busca un código para operar stock o ver/descargar su código de barras.
        </p>
      )}

      {info && <div className="alert ok">{info}</div>}
      {error && <div className="error">{error}</div>}

      {/* Modal de confirmación */}
      <ConfirmDialog
        open={confirmOpen}
        title={confirmTitle}
        description={confirmDesc}
        confirmText={
          pending?.type === 'IN' ? 'Confirmar entrada' :
          pending?.type === 'OUT' ? 'Confirmar salida'  : 'Confirmar ajuste'
        }
        cancelText="Cancelar"
        tone={pending?.type === 'OUT' ? 'danger' : 'default'}
        loading={!!loadingMove}
        onConfirm={doMove}
        onCancel={()=>!loadingMove && setConfirmOpen(false)}
      />
    </section>
  );
}

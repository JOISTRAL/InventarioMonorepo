import { createContext, useContext, useMemo, useState, useEffect, useCallback } from 'react';

type ToastKind = 'success' | 'info' | 'warn' | 'error';
type Toast = { id: string; kind: ToastKind; text: string; t: number; life: number };

const Ctx = createContext<(t: Omit<Toast,'id'|'t'>)=>void>(()=>{});

/** Mapea el tipo a la variante de Alert de tu PageSkin */
function kindToAlertClass(kind: ToastKind){
  switch(kind){
    case 'success': return '--ok';
    case 'info':    return '--info';
    case 'warn':    return '--warn';
    case 'error':   return '--danger';
  }
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  // push con id y timestamp
  const push = useCallback((t: Omit<Toast,'id'|'t'>) => {
    const id = Math.random().toString(36).slice(2);
    setToasts(list => [...list, { ...t, id, t: Date.now() }]);
  }, []);

  // expone API global opcional
  useEffect(()=>{ toast._push = push; return ()=>{ toast._push = null; }; }, [push]);

  // autocierre por intervalo
  useEffect(() => {
    const i = setInterval(() => {
      const now = Date.now();
      setToasts(list => list.filter(t => now - t.t < t.life));
    }, 250);
    return () => clearInterval(i);
  }, []);

  const onClose = useCallback((id:string)=>{
    setToasts(list=>list.filter(t=>t.id!==id));
  }, []);

  return (
    <Ctx.Provider value={push}>
      {children}
      <Toaster toasts={toasts} onClose={onClose}/>
    </Ctx.Provider>
  );
}

export function useToast() {
  const push = useContext(Ctx);
  return useMemo(() => ({
    success: (text: string, life=3500) => push({ kind:'success', text, life }),
    info:    (text: string, life=3500) => push({ kind:'info',    text, life }),
    warn:    (text: string, life=4500) => push({ kind:'warn',    text, life }),
    error:   (text: string, life=5500) => push({ kind:'error',   text, life }),
  }), [push]);
}

/** API global opcional (útil fuera de React) */
export const toast = {
  _push: null as null | ((t: Omit<Toast,'id'|'t'>)=>void),
  success(text: string, life=3500){ this._push?.({kind:'success', text, life}); },
  info(text: string, life=3500){ this._push?.({kind:'info', text, life}); },
  warn(text: string, life=4500){ this._push?.({kind:'warn', text, life}); },
  error(text: string, life=5500){ this._push?.({kind:'error', text, life}); },
};

function Icon({ kind }: { kind: ToastKind }){
  switch(kind){
    case 'success':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6"/>
          <path d="M8.5 12.5l2.5 2.5 4.5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      );
    case 'info':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6"/>
          <path d="M12 8.2v.01M12 10.5v6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
        </svg>
      );
    case 'warn':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path d="M12 4l9 15H3L12 4Z" stroke="currentColor" strokeWidth="1.6"/>
          <path d="M12 10v4M12 17.5v.01" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
        </svg>
      );
    case 'error':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8"/>
          <path d="M9 9l6 6M15 9l-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
        </svg>
      );
  }
}

function Toaster({ toasts, onClose }: { toasts: Toast[]; onClose: (id:string)=>void }) {
  return (
    // Usa el contenedor flotante del skin (esquina superior derecha)
    <div className="ps alert-float --tr" aria-live="polite" aria-atomic="true">
      {toasts.map(t => (
        <div
          key={t.id}
          className={`alert is-floating ${kindToAlertClass(t.kind)}`}
          role="status"
          style={{ marginBottom: 10 }}
        >
          <span className="ico" aria-hidden><Icon kind={t.kind}/></span>
          <div className="body">
            {/* título sutil según tipo */}
            <div className="title">
              {t.kind === 'success' ? 'Éxito'
               : t.kind === 'info'   ? 'Info'
               : t.kind === 'warn'   ? 'Advertencia'
               : 'Error'}
            </div>
            <div className="msg">{t.text}</div>
          </div>
          <button className="close" onClick={()=>onClose(t.id)} aria-label="Cerrar notificación">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path d="M6 6l12 12M18 6l-12 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
            </svg>
          </button>
        </div>
      ))}
    </div>
  );
}

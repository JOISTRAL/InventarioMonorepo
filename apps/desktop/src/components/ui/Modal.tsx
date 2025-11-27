import { useEffect } from 'react';
import { createPortal } from 'react-dom';

type Props = {
  open: boolean;
  title?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;          // botones de acción
};

export default function Modal({ open, title, onClose, children, footer }: Props){
  // cerrar con ESC
  useEffect(()=>{
    if(!open) return;
    const onKey = (e: KeyboardEvent)=>{ if(e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return ()=> window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // bloquear scroll body
  useEffect(()=>{
    if(!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return ()=>{ document.body.style.overflow = prev; };
  }, [open]);

  if(!open) return null;
  return createPortal(
    <>
      <div className="ps modal-backdrop" onClick={onClose} />
      <div className="ps modal-card" role="dialog" aria-modal="true" aria-label={title || 'Diálogo'}>
        <div className="modal-panel" onClick={(e)=>e.stopPropagation()}>
          <div className="modal-head">
            {title ? <h3 className="modal-title">{title}</h3> : <span />}
            <button className="modal-close" onClick={onClose} aria-label="Cerrar">×</button>
          </div>
          <div>{children}</div>
          {footer && <div className="modal-actions">{footer}</div>}
        </div>
      </div>
    </>,
    document.body
  );
}

import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

type Kind = 'ok' | 'warn' | 'danger' | 'info';
type Pos  = 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';

export function Alert({
  kind = 'ok',
  title,
  children,
  onClose,
  compact = false,
  className = '',
  /* === NUEVO === */
  floating = false,          // si true, se muestra fijo sobre la UI
  position = 'top-right',    // esquina
  ttl,                        // autocierre (ms). Si no se pasa: ok/info/warn = 3500ms; danger = sticky
}: {
  kind?: Kind;
  title?: React.ReactNode;
  children: React.ReactNode;
  onClose?: () => void;
  compact?: boolean;
  className?: string;

  floating?: boolean;
  position?: Pos;
  ttl?: number;
}) {
  const tone = `--${kind}`;
  const role = (kind === 'danger' || kind === 'warn') ? 'alert' : 'status';

  const Icon = () => {
    switch (kind) {
      case 'ok':
        return (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
            <path d="M8 12.5l2.6 2.6L16.5 9.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );
      case 'info':
        return (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
            <path d="M12 7.5h.01M11 11h2v5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        );
      case 'warn':
        return (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path d="M12 4l9 15H3L12 4Z" stroke="currentColor" strokeWidth="1.8" />
            <path d="M12 10v4M12 16.5v.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        );
      case 'danger':
        return (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
            <path d="M9 9l6 6M15 9l-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        );
    }
  };

  // === Autocierre sólo cuando está flotante (opcional) ===
  useEffect(() => {
    if (!floating) return;
    const defaultTTL = (ttl ?? (kind === 'danger' ? 0 : 3500));
    if (!defaultTTL || defaultTTL <= 0 || !onClose) return;
    const h = setTimeout(() => onClose?.(), defaultTTL);
    return () => clearTimeout(h);
  }, [floating, ttl, kind, onClose]);

  const body = (
    <div
      role={role}
      className={`ps alert ${tone} ${compact ? '--compact' : ''} ${floating ? 'is-floating' : ''} ${className}`}
    >
      <span className="ico" aria-hidden><Icon /></span>

      <div className="body">
        {title && <div className="title">{title}</div>}
        <div className="msg">{children}</div>
      </div>

      {onClose && (
        <button className="close" onClick={onClose} aria-label="Cerrar aviso">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
      )}
    </div>
  );

  if (!floating) return body;

  // Flotante: portal a body con envoltura que fija posición
  const posClass =
    position === 'top-left' ? '--tl' :
    position === 'bottom-right' ? '--br' :
    position === 'bottom-left' ? '--bl' : '--tr';

  if (typeof document === 'undefined') return body;

  return createPortal(
    <div className={`ps alert-float ${posClass}`}>
      {body}
    </div>,
    document.body
  );
}

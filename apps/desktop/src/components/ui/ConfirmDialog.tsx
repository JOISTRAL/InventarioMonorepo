import React from 'react';

type Tone = 'default' | 'danger';

type Props = {
  open: boolean;
  title: string;
  description?: string;
  confirmText: string;
  cancelText?: string;
  tone?: Tone;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void | false;
  children?: React.ReactNode;
  /** Deshabilita el botón Confirmar (útil para validaciones externas) */
  disableConfirm?: boolean;
};

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmText,
  cancelText = 'Cancelar',
  tone = 'default',
  loading = false,
  onConfirm,
  onCancel,
  children,
  disableConfirm = false,
}: Props) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="modal-overlay"
      style={{
        position: 'fixed', inset: 0, zIndex: 60,
        background: 'rgba(0,0,0,.55)',
        display: 'grid', placeItems: 'center',
        padding: 16,
      }}
      onClick={() => !loading && onCancel()}
    >
      <div
        className="panel"
        style={{ width: 'min(560px, 96vw)', boxShadow: 'var(--shadow-2)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 style={{ marginTop: 0 }}>{title}</h3>

        {description && (
          <p className="muted" style={{ whiteSpace: 'pre-wrap', marginTop: 6 }}>
            {description}
          </p>
        )}

        {children && <div style={{ marginTop: 10 }}>{children}</div>}

        <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
          <button className="btn btn-outline" disabled={loading} onClick={onCancel}>
            {cancelText}
          </button>
          <button
            className={`btn btn-primary${tone === 'danger' ? ' btn-danger' : ''} ${loading ? 'is-loading' : ''}`}
            disabled={loading || disableConfirm}
            onClick={onConfirm}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

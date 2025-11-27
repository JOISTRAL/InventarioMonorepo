import { useState, useRef } from 'react';
import { login } from '../api';

function LoginView({ onOk }: { onOk: () => void }) {
  const [u, setU] = useState('');
  const [p, setP] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setL] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const pwdRef = useRef<HTMLInputElement>(null);

  const C = {
    bg: '#0f1720',
    text: '#e5e7eb',
    muted: '#9aa3b2',
    indigo: '#5b5bd6',
    indigo2: '#4545c6',
    bd: 'rgba(255,255,255,.10)',
    bd2: 'rgba(255,255,255,.16)',
  } as const;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!u.trim() || !p.trim()) {
      setErr('Escribe usuario y contraseña');
      return;
    }
    setL(true);
    setErr(null);
    try {
      await login(u.trim(), p);
      onOk();
    } catch (e: any) {
      // El backend devuelve 401 con { message: 'Credenciales inválidas' }
      setErr(e?.message || 'No se pudo iniciar sesión');
    } finally {
      setL(false);
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        background:
          'radial-gradient(1200px 600px at 20% -10%, rgba(91,91,214,.08) 0%, transparent 55%), #0f1720',
        color: C.text,
        fontFamily:
          'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial',
        padding: 24,
      }}
    >
      <div
        role="dialog"
        aria-labelledby="login-title"
        style={{
          width: 'min(460px, 92vw)',
          background:
            'linear-gradient(180deg, rgba(17,26,36,.94) 0%, rgba(17,26,36,.88) 100%)',
          border: `1px solid ${C.bd}`,
          borderRadius: 16,
          boxShadow: '0 16px 54px rgba(0,0,0,.55)',
          padding: 22,
        }}
      >
        {/* Branding */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            marginBottom: 8,
            color: '#c7c9ff',
            fontWeight: 900,
            letterSpacing: '.02em',
          }}
        >
          <span
            aria-hidden
            style={{
              width: 14,
              height: 14,
              borderRadius: 999,
              background: C.indigo,
              boxShadow: '0 0 0 6px rgba(91,91,214,.22)',
              display: 'inline-block',
            }}
          />
          INVENTARIO
        </div>

        {/* Título */}
        <h1
          id="login-title"
          style={{
            margin: '6px 0 6px',
            fontSize: 'clamp(28px, 4vw, 40px)',
            fontWeight: 900,
            letterSpacing: '-.02em',
            textShadow: '0 10px 28px rgba(0,0,0,.35)',
            lineHeight: 1.06,
            borderBottom: '1px solid rgba(91,91,214,.35)',
            paddingBottom: 6,
          }}
        >
          Iniciar sesión
        </h1>
        <p style={{ color: C.muted, marginTop: 6, marginBottom: 18 }}>
          Ingresa tus credenciales para continuar.
        </p>

        {/* Form */}
        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 12 }}>
          {/* Usuario */}
          <div style={{ position: 'relative', width: '100%' }}>
            <span
              aria-hidden
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                opacity: 0.9,
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M20 22a8 8 0 0 0-16 0"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <input
              value={u}
              onChange={(e) => setU(e.target.value)}
              placeholder="Usuario"
              autoComplete="username"
              inputMode="text"
              style={{
                display: 'block',
                width: '100%',
                maxWidth: '100%',
                boxSizing: 'border-box',
                padding: '12px 14px 12px 40px',
                borderRadius: 12,
                border: '1px solid rgba(255,255,255,.16)',
                background: 'rgba(17,24,39,.6)',
                color: '#e5e7eb',
                fontSize: 15,
                outline: 'none',
              }}
              onFocus={(e) =>
                (e.currentTarget.style.boxShadow =
                  '0 0 0 4px rgba(91,91,214,.30)')
              }
              onBlur={(e) => (e.currentTarget.style.boxShadow = 'none')}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  // al presionar Enter en usuario, salta a password
                  e.preventDefault();
                  pwdRef.current?.focus();
                }
              }}
            />
          </div>

          {/* Password */}
          <div style={{ position: 'relative', width: '100%' }}>
            <span
              aria-hidden
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                opacity: 0.9,
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <rect
                  x="3"
                  y="11"
                  width="18"
                  height="10"
                  rx="2.5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                />
                <path
                  d="M7 11V8a5 5 0 1 1 10 0v3"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </span>

            <input
              ref={pwdRef}
              value={p}
              onChange={(e) => setP(e.target.value)}
              type={showPwd ? 'text' : 'password'}
              placeholder="Contraseña"
              autoComplete="current-password"
              style={{
                display: 'block',
                width: '100%',
                maxWidth: '100%',
                boxSizing: 'border-box',
                padding: '12px 44px 12px 40px', // espacio para el ojo
                borderRadius: 12,
                border: '1px solid rgba(255,255,255,.16)',
                background: 'rgba(17,24,39,.6)',
                color: '#e5e7eb',
                fontSize: 15,
                outline: 'none',
              }}
              onFocus={(e) =>
                (e.currentTarget.style.boxShadow =
                  '0 0 0 4px rgba(91,91,214,.30)')
              }
              onBlur={(e) => (e.currentTarget.style.boxShadow = 'none')}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSubmit(e as any);
              }}
            />

            <button
              type="button"
              aria-label={showPwd ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              onClick={() => setShowPwd((s) => !s)}
              style={{
                position: 'absolute',
                right: 8,
                top: '50%',
                transform: 'translateY(-50%)',
                width: 36,
                height: 36,
                borderRadius: 10,
                border: '1px solid rgba(255,255,255,.16)',
                background: 'rgba(17,24,39,.6)',
                color: '#9aa3b2',
                display: 'inline-grid',
                placeItems: 'center',
                cursor: 'pointer',
              }}
            >
              {showPwd ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M3 3l18 18"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                  <path
                    d="M2 12s4-7 10-7 10 7 10 7a17 17 0 0 1-4.2 4.4"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                  <path
                    d="M9.9 9.9A3 3 0 0 0 12 15a3 3 0 0 0 2.1-.9"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  />
                  <circle
                    cx="12"
                    cy="12"
                    r="3"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  />
                </svg>
              )}
            </button>
          </div>

          {/* Acciones */}
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <button
              disabled={loading || !u.trim() || !p.trim()}
              type="submit"
              style={{
                appearance: 'none',
                border: 'none',
                cursor: 'pointer',
                borderRadius: 12,
                height: 44,
                padding: '0 16px',
                fontWeight: 800,
                fontSize: 15,
                letterSpacing: '.01em',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                background: `linear-gradient(180deg, ${C.indigo} 0%, ${C.indigo2} 100%)`,
                color: '#fff',
                boxShadow: '0 12px 28px rgba(91,91,214,.35)',
                opacity: loading ? 0.7 : 1,
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path d="M20 6l-11 11-5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              {loading ? 'Entrando…' : 'Entrar'}
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => { setU('admin'); setP('admin123'); }}
              title="Rellenar demo"
              style={{
                appearance: 'none',
                border: `1px solid ${C.bd2}`,
                background: 'transparent',
                color: C.muted,
                borderRadius: 12,
                height: 44,
                padding: '0 14px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/>
              </svg>
              Demo
            </button>
          </div>

          {/* Error */}
          {err && (
            <div
              role="status"
              aria-live="polite"
              style={{
                display: 'grid',
                gridTemplateColumns: 'auto 1fr',
                alignItems: 'center',
                gap: 10,
                padding: '10px 12px',
                borderRadius: 12,
                border: `1px solid rgba(239,68,68,.45)`,
                background: 'rgba(239,68,68,.12)',
                color: '#fecaca',
                marginTop: 4,
              }}
            >
              <span aria-hidden style={{ display: 'inline-grid', placeItems: 'center' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path d="M12 4l9 16H3L12 4z" stroke="currentColor" strokeWidth="1.6"/>
                  <path d="M12 10v5M12 18.2v.01" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
                </svg>
              </span>
              <div>
                <strong>Error:</strong> <span>{err}</span>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

export default LoginView;

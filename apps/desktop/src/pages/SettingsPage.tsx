import { useEffect, useMemo, useState } from 'react';
import QRCode from 'react-qr-code';
import { getUser } from '../api';

const LS_KEY = 'inv.api.base';

function defaultApiBase() {
  const host = (typeof location !== 'undefined' && location.hostname)
    ? location.hostname
    : '127.0.0.1';
  return `http://${host}:3000`;
}

type LanInfo = {
  ips: string[];
  port: number;
  baseUrl: string;
  qrPayload?: { t: string; api: string; v: number } | any;
};

export default function SettingsPage() {
  const u = getUser();
  const isAdmin = u?.role === 'ADMIN';

  const [apiBase, setApiBase] = useState<string>(defaultApiBase());
  const [msg, setMsg] = useState<string>('');
  const [lan, setLan] = useState<LanInfo | null>(null);
  const [showQR, setShowQR] = useState(false);

  // ---- Carga lo guardado en localStorage ----
  useEffect(() => {
    const saved = localStorage.getItem(LS_KEY);
    if (saved) setApiBase(saved);
  }, []);

  // ---- Descubre LAN (si la API corre local) ----
  useEffect(() => {
    (async () => {
      try {
        const r = await fetch('http://localhost:3000/lan', { cache: 'no-store' });
        if (r.ok) setLan(await r.json());
      } catch {
        /* sin problema si no está */
      }
    })();
  }, []);

  // Si llega lan.baseUrl y NO había valor guardado, usarlo en el input
  useEffect(() => {
    if (!lan?.baseUrl) return;
    const saved = localStorage.getItem(LS_KEY);
    if (!saved) {
      setApiBase(lan.baseUrl);
    }
  }, [lan?.baseUrl]);

  function saveApiBaseLocal(v: string) {
    const norm = v.trim().replace(/\/+$/, '');
    localStorage.setItem(LS_KEY, norm);
    setApiBase(norm);
    setMsg('Guardado ✓');
    setTimeout(() => setMsg(''), 2000);
  }

  async function handleSave() {
    if (!/^https?:\/\/.+/.test(apiBase)) {
      setMsg('URL inválida');
      return;
    }
    saveApiBaseLocal(apiBase);
  }

  async function handlePing() {
    setMsg('Probando…');
    try {
      const r = await fetch(`${apiBase.replace(/\/+$/,'')}/health`, { cache: 'no-store' });
      if (!r.ok) { setMsg(`Fallo: HTTP ${r.status}`); return; }
      setMsg('Conectado ✓');
    } catch (e: any) {
      setMsg(`Error: ${e?.message ?? e}`);
    } finally {
      setTimeout(() => setMsg(''), 2500);
    }
  }

  // ---- Payload del QR: lo que la app móvil sabe leer ----
  const qrJson = useMemo(() => {
    // Si el backend ya mandó qrPayload, lo usamos tal cual
    if (lan?.qrPayload) {
      return JSON.stringify(lan.qrPayload);
    }

    // Respaldo: usamos lo que esté en el input
    const base = apiBase.replace(/\/+$/, '');
    return JSON.stringify({ t: 'inv.config', api: base, v: 1 });
  }, [lan?.qrPayload, apiBase]);

  // ---- Modal QR: cierre con Esc ----
  useEffect(() => {
    if (!showQR) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setShowQR(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showQR]);

  if (!isAdmin) {
    return (
      <div className="ps stack" style={{ padding: 16 }}>
        <h1 className="title" style={{ marginBottom: 10 }}>Ajustes</h1>
        <div className="alert --danger" role="status" aria-live="polite">
          <span className="ico" aria-hidden>!</span>
          <div className="body">
            <div className="title">No autorizado</div>
            <div className="msg">Necesitas rol ADMIN para ver esta sección.</div>
          </div>
          <button className="close" aria-label="Cerrar aviso">×</button>
        </div>
      </div>
    );
  }

  return (
    <section className="panel --vfill ps">
      <div className="row" style={{justifyContent:'space-between'}}>
        <h1 className="title">AJUSTES</h1>
      </div>

      {/* Bloque conexión API */}
      <section className="panel panel--form" aria-labelledby="api-conn-title" style={{ marginBottom: 12 }}>
        <h3 id="api-conn-title" style={{ marginTop: 0 }}>Conexión con API</h3>

        <div className="filters-row" style={{ margin: 0, padding: 0 }}>
          <span className="chip">
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
              <path d="M3 12h18M3 6h18M3 18h18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
            </svg>
            {lan?.baseUrl ? 'Modo LAN disponible' : 'LAN no detectada'}
          </span>
        </div>

        <div className="form-grid" style={{ gridTemplateColumns: '1fr auto auto', alignItems: 'end', marginTop: 12 }}>
          <label className="field" style={{ minWidth: 0 }}>
            <span className="field-label">URL base de la API</span>
            <div className="input-wrap">
              <span className="icon" aria-hidden>
                <svg width="18" height="18" viewBox="0 0 24 24">
                  <path d="M4 12a8 8 0 0 1 16 0" stroke="currentColor" strokeWidth="1.6" fill="none"/>
                  <circle cx="12" cy="12" r="2" fill="currentColor"/>
                </svg>
              </span>
              <input
                className="input icon-left"
                value={apiBase}
                onChange={e => setApiBase(e.currentTarget.value)}
                placeholder="http://192.168.0.xxx:3000"
                inputMode="url"
                spellCheck={false}
              />
            </div>
            {!!msg && <div className="field-hint">{msg}</div>}
          </label>

          <button className="btn btn-outline" onClick={handleSave} title="Guardar URL">
            Guardar
          </button>
          <button className="btn btn-primary" onClick={handlePing} title="Hacer ping a /health">
            Probar /health
          </button>
        </div>

        <div className="row" style={{ marginTop: 10 }}>
          {lan?.baseUrl && (
            <button className="btn btn-ghost" onClick={() => saveApiBaseLocal(lan.baseUrl)}>
              Usar sugerida LAN ({lan.baseUrl})
            </button>
          )}
          <button className="btn btn-ghost" onClick={() => setShowQR(true)}>
            <span aria-hidden style={{ display: 'inline-grid', placeItems: 'center', marginRight: 6 }}>
              <svg width="16" height="16" viewBox="0 0 24 24">
                <path d="M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM17 13h4v4M13 17h4v4" stroke="currentColor" strokeWidth="1.6" fill="none"/>
              </svg>
            </span>
            Enlazar celular (QR)
          </button>
        </div>
      </section>

      {/* Diagnóstico */}
      <section className="panel">
        <h3 style={{ marginTop: 0 }}>Diagnóstico rápido</h3>
        <div style={{ display: 'grid', gap: 6, fontSize: 14 }}>
          <div><b>Admin</b>: {u?.username ?? '—'} ({u?.role ?? '—'})</div>
          <div><b>Guardado</b>: {apiBase}</div>
          <div><b>Sugerido LAN</b>: {lan?.baseUrl ?? '—'}</div>
          <div><b>IPs</b>: {lan?.ips?.join(', ') ?? '—'}</div>
        </div>
      </section>

      {/* Modal QR */}
      {showQR && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setShowQR(false); }}
        >
          <div className="modal-panel" role="document" style={{ width: 'min(520px, 94vw)', padding: 16 }}>
            <div className="modal-head">
              <h3 className="modal-title" style={{ margin: 0 }}>Enlazar celular</h3>
              <button
                className="modal-close"
                aria-label="Cerrar"
                onClick={() => setShowQR(false)}
              >
                ×
              </button>
            </div>

            <div className="modal-body" style={{ display: 'grid', gap: 12 }}>
              <div className="muted">Escanea este código con la app móvil para configurar la URL.</div>
              <div style={{ display: 'grid', placeItems: 'center' }}>
                <div style={{ background: '#fff', padding: 12, borderRadius: 12 }}>
                  <QRCode value={qrJson} size={240} />
                </div>
              </div>
              <div className="muted" style={{ fontSize: 12, wordBreak: 'break-all' }}>
                {qrJson}
              </div>
            </div>

            <div className="modal-actions">
              <div className="spacer" />
              <button
                className="btn btn-outline"
                onClick={() => { navigator.clipboard.writeText(qrJson); setMsg('Copiado ✓'); }}
              >
                Copiar JSON
              </button>
              <button className="btn btn-primary" onClick={() => setShowQR(false)}>
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

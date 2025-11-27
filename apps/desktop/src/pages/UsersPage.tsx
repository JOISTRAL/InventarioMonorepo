import { useEffect, useMemo, useRef, useState } from 'react';
import { listUsers, registerUser, setUserActive, deleteUserApi, getUser } from './../api';
import { paginate } from '../lib/utils';
import '../styles/PageSkin.css';
import { useToast } from '../components/ui/Toasts';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { Alert } from '../components/ui/Alert';

type Role = 'ADMIN'|'OPERADOR';
type Row  = { id:string; username:string; role:Role; isActive:boolean; createdAt:string };

/* ====== Alerta flotante (una a la vez) ====== */
type AlertItem = {
  kind: 'ok'|'warn'|'danger'|'info';
  title?: string;
  msg: React.ReactNode;
  sticky?: boolean;
};

export default function UsersPage() {
  const { success, info, warn, error } = useToast();

  // ---- usuario actual (persistido por tu auth)
  const me = getUser(); // { id, username, role } | null

  // helpers de permisos (booleans puros)
  const isSelf       = (u: Row) => !!me && me.username === u.username;
  const isAdminRow   = (u: Row) => u.role === 'ADMIN';
  const disableRow   = (u: Row) => isAdminRow(u) || isSelf(u); // no se puede actuar sobre ADMIN ni sobre ti

  // ---- alerta flotante ----
  const [alert, setAlert] = useState<AlertItem | null>(null);
  const timerRef = useRef<number | null>(null);

  function dismissAlert() {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    setAlert(null);
  }
  function pushAlert(a: AlertItem) {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    setAlert(a);
    if (a.kind !== 'danger' && !a.sticky) {
      timerRef.current = window.setTimeout(() => dismissAlert(), 4000);
    }
  }
  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  // ---- state base
  const [showPw, setShowPw] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [q, setQ]       = useState('');
  const [role, setRole] = useState<'ALL' | Role>('ALL');
  const [page, setPage] = useState(1);

  const [form, setForm] = useState<{username:string; password:string; role:Role}>({
    username:'', password:'', role:'OPERADOR'
  });
  const [creating, setCreating] = useState(false);

  const [confirmRow, setConfirmRow] = useState<Row | null>(null);
  const [deleting, setDeleting] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLDivElement>(null);

  async function load() {
    try {
      const data = await listUsers();
      // Asegura shape esperado
      const safe = Array.isArray(data) ? data.map(u => ({
        id: (u as any).id,
        username: (u as any).username,
        role: (u as any).role as Role,
        isActive: !!(u as any).isActive,
        createdAt: (u as any).createdAt,
      })) as Row[] : [];
      setRows(safe);
    } catch {
      error('No se pudo cargar la lista de usuarios');
      pushAlert({ kind:'danger', title:'Error al cargar', msg:'No se pudo obtener la lista de usuarios.' });
    }
  }
  useEffect(() => { load(); }, []); // eslint-disable-line

  // accesos rápidos
  const hasFilters = q.trim() !== '' || role !== 'ALL';
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault(); searchRef.current?.focus();
      }
      if (e.key === 'Escape') {
        if (hasFilters) { clearFilters(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [q, role]); // eslint-disable-line

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows.filter(r => {
      const byRole = role === 'ALL' || r.role === role;
      const byText = t === '' || r.username.toLowerCase().includes(t) || r.role.toLowerCase().includes(t);
      return byRole && byText;
    });
  }, [rows, q, role]);

  useEffect(() => {
    if (rows.length && filtered.length === 0) {
      const rolTxt = role === 'ALL' ? 'todos los roles' : role;
      info(`Sin coincidencias para “${q || '—'}” en ${rolTxt}`);
      pushAlert({
        kind: 'info',
        title: 'Sin resultados',
        msg: <>No hay coincidencias para <strong>“{q || '—'}”</strong> en <strong>{rolTxt}</strong>.</>,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered.length]);

  const { slice, pages, total } = useMemo(() => paginate(filtered, page, 7), [filtered, page]);
  const activeCount = useMemo(() => rows.filter(r => r.isActive).length, [rows]);

  function clearFilters(){ setQ(''); setRole('ALL'); setPage(1); }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.username.trim()) { warn('Escribe un nombre de usuario'); pushAlert({kind:'warn', title:'Falta usuario', msg:'Escribe un nombre de usuario.'}); return; }
    if (!form.password)        { warn('Escribe una contraseña'); pushAlert({kind:'warn', title:'Falta contraseña', msg:'Escribe una contraseña.'}); return; }
    if (form.password.length < 6) { warn('La contraseña es muy corta (mínimo 6)'); pushAlert({kind:'warn', title:'Contraseña corta', msg:'Usa al menos 6 caracteres.'}); return; }

    try {
      setCreating(true);
      const username = form.username;
      await registerUser(form);
      success(`Cuenta creada: ${username}`);
      pushAlert({ kind:'ok', title:'Usuario creado', msg:<>Se creó la cuenta <strong>{username}</strong>.</> });
      setForm({ username:'', password:'', role:'OPERADOR' });
      await load();
      setPage(1);
    } catch (e:any) {
      const msg = (e?.message || '').toLowerCase();
      if (msg.includes('unique') || msg.includes('existe') || msg.includes('409')) {
        error(`El usuario ${form.username} ya existe`);
        pushAlert({ kind:'danger', title:'Usuario duplicado', msg:<>El usuario <strong>{form.username}</strong> ya existe.</>, sticky:true });
      } else {
        error('No se pudo crear el usuario. Intenta de nuevo');
        pushAlert({ kind:'danger', title:'Error creando usuario', msg:'Intenta nuevamente en unos segundos.' });
      }
    } finally {
      setCreating(false);
    }
  }

  async function toggleActive(row: Row) {
    // protección UI/lógica
    if (isAdminRow(row)) {
      warn('No puedes desactivar una cuenta ADMIN');
      pushAlert({ kind:'warn', title:'Acción no permitida', msg:'No se puede desactivar una cuenta con rol ADMIN.' });
      return;
    }
    if (isSelf(row)) {
      warn('No puedes desactivarte a ti mismo');
      pushAlert({ kind:'warn', title:'Acción no permitida', msg:'No puedes desactivar tu propia cuenta.' });
      return;
    }

    const next = !row.isActive;
    setRows(prev => prev.map(r => r.id === row.id ? ({ ...r, isActive: next }) : r));
    try {
      await setUserActive(row.id, next);
      success(next ? `Cuenta de ${row.username} activada` : `Cuenta de ${row.username} suspendida`);
      pushAlert({
        kind: next ? 'ok' : 'info',
        title: next ? 'Cuenta activada' : 'Cuenta suspendida',
        msg: <>La cuenta de <strong>{row.username}</strong> fue {next ? 'activada' : 'suspendida'}.</>,
      });
    } catch {
      setRows(prev => prev.map(r => r.id === row.id ? ({ ...r, isActive: !next }) : r));
      error('No se pudo cambiar el estado de la cuenta');
      pushAlert({ kind:'danger', title:'Error de estado', msg:'No se pudo actualizar el estado de la cuenta.' });
    }
  }

  function askRemove(row: Row) { setConfirmRow(row); }
  async function confirmRemove() {
    if (!confirmRow) return;
    const target = confirmRow;

    // protecciones también en servidor, pero bloqueamos en UI
    if (isAdminRow(target)) {
      setConfirmRow(null);
      warn('No puedes eliminar una cuenta ADMIN');
      pushAlert({ kind:'warn', title:'Acción no permitida', msg:'No se puede eliminar una cuenta con rol ADMIN.' });
      return;
    }
    if (isSelf(target)) {
      setConfirmRow(null);
      warn('No puedes eliminar tu propia cuenta');
      pushAlert({ kind:'warn', title:'Acción no permitida', msg:'No puedes eliminar tu propia cuenta.' });
      return;
    }

    setDeleting(true);

    const snapshot = rows;
    setRows(prev => prev.filter(r => r.id !== target.id));

    try {
      await deleteUserApi(target.id);
      success(`Usuario ${target.username} eliminado`);
      pushAlert({ kind:'ok', title:'Usuario eliminado', msg:<>Se eliminó <strong>{target.username}</strong>.</> });
      setConfirmRow(null);
    } catch {
      setRows(snapshot);
      error('No se pudo eliminar el usuario');
      pushAlert({ kind:'danger', title:'No se eliminó', msg:'Hubo un problema eliminando el usuario.' });
    } finally {
      setDeleting(false);
    }
  }

  // === KPIs globales
  const kpis = useMemo(() => {
    const totalAll   = rows.length;
    const activeAll  = rows.filter(r => r.isActive).length;
    const inactiveAll= Math.max(0, totalAll - activeAll);
    const rawPct = totalAll > 0 ? Math.round((activeAll / totalAll) * 100) : 0;
    const pct    = Math.max(0, Math.min(100, rawPct));
    return { totalAll, activeAll, inactiveAll, pct };
  }, [rows]);

  return (
    <section className="panel --vfill ps">
      {/* HEAD */}
      <div>
        <div className="row" style={{justifyContent:'space-between'}}>
          <h1 className="title">USUARIOS</h1>
        </div>

        {/* MÉTRICAS */}
        <div className="kpis" style={{ marginBottom: 12 }}>
          <div className="kpi kpi-blue" role="figure" aria-label={`Total de usuarios: ${kpis.totalAll}`}>
            <span className="kpi-ico" aria-hidden>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
                <path d="M19.5 10a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z" stroke="currentColor" strokeWidth="1.6"/>
                <path d="M20.5 21a6.5 6.5 0 0 0-13 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
                <path d="M4 18.5a5 5 0 0 1 3.6-4.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity=".7"/>
              </svg>
            </span>
            <div className="kpi-label">Total de usuarios</div>
            <div className="kpi-value">{kpis.totalAll}</div>
            <div className="kpi-sub">En el sistema</div>
          </div>

          <div className="kpi kpi-green" role="figure" aria-label={`Usuarios activos: ${kpis.activeAll}`}>
            <span className="kpi-ico -ok" aria-hidden>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6"/>
                <path d="M8 12.5l2.6 2.6L16.5 9.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </span>
            <div className="kpi-label">Usuarios activos</div>
            <div className="kpi-value">{kpis.activeAll}</div>
            <div className="kpi-sub">Con acceso · {kpis.pct}%</div>
            <div className="kpi-meter" aria-hidden><span style={{ width: `${kpis.pct}%` }} /></div>
          </div>

          <div className="kpi kpi-gray" role="figure" aria-label={`Usuarios inactivos: ${kpis.inactiveAll}`}>
            <span className="kpi-ico" aria-hidden>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" opacity=".85"/>
                <path d="M8 12h8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
              </svg>
            </span>
            <div className="kpi-label">Inactivos</div>
            <div className="kpi-value">{kpis.inactiveAll}</div>
            <div className="kpi-sub">Sin acceso</div>
          </div>
        </div>

        {/* Crear usuario */}
        <div ref={formRef} className="panel panel--form" style={{ marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>Crear nuevo usuario</h3>

          <form className="form form-grid" onSubmit={submit}>
            {/* Usuario */}
            <label className="field">
              <span className="field-label">Usuario</span>
              <div className="input-wrap">
                <span className="icon" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M20 22a8 8 0 0 0-16 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </span>
                <input
                  className="input icon-left --lg"
                  placeholder="Ej: operador01"
                  value={form.username}
                  onChange={e=>setForm(s=>({ ...s, username:e.target.value }))}
                  autoComplete="username"
                />
              </div>
              <small className="field-hint">Letras, números y guiones bajos.</small>
            </label>

            {/* Password */}
            <label className="field">
              <span className="field-label">Contraseña (mín. 6)</span>
              <div className="input-wrap">
                <span className="icon" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <rect x="3" y="11" width="18" height="10" rx="2.5" stroke="currentColor" strokeWidth="1.6"/>
                    <path d="M7 11V8a5 5 0 1 1 10 0v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
                  </svg>
                </span>

                <input
                  className="input icon-left --lg with-addon-right"
                  type={showPw ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={form.password}
                  onChange={e=>setForm(s=>({ ...s, password:e.target.value }))}
                  autoComplete="new-password"
                  minLength={6}
                />

                <button
                  type="button"
                  className="addon-right"
                  aria-label={showPw ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  aria-pressed={showPw}
                  title={showPw ? 'Ocultar' : 'Mostrar'}
                  onClick={()=>setShowPw(v=>!v)}
                >
                  {showPw ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                      <path d="M3 3l18 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
                      <path d="M10.6 10.6A3 3 0 0 0 12 15a3 3 0 0 0 2.4-1.2M9.5 5.1A10.8 10.8 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M5.1 9.5A17.6 17.6 0 0 0 2 12s3.5 7 10 7c1 0 2-.1 2.9-.3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" stroke="currentColor" strokeWidth="1.6"/>
                      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6"/>
                    </svg>
                  )}
                </button>
              </div>
              <small className="field-hint">Usa al menos 6 caracteres.</small>
            </label>

            {/* Rol */}
            <label className="field">
              <span className="field-label">Rol</span>
              <div className="select-wrap">
                <span className="icon" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M12 3l8 3v6c0 5-3.5 8.5-8 9-4.5-.5-8-4-8-9V6l8-3Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </span>
                <select
                  className="select icon-left --lg"
                  value={form.role}
                  onChange={e=>setForm(s=>({ ...s, role: e.target.value as Role }))}
                >
                  <option value="OPERADOR">OPERADOR</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
              <small className="field-hint">Define permisos del usuario.</small>
            </label>

            {/* CTA */}
            <button
              className={`btn btn-primary ${creating ? 'is-loading':''}`}
              type="submit"
              disabled={!form.username || !form.password || form.password.length<6 || creating}
              title="Crear cuenta"
              style={{ minWidth: 160 }}
            >
              <span style={{display:'inline-grid', placeItems:'center', marginRight:6}} aria-hidden>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                </svg>
              </span>
              {creating ? 'Creando…' : 'Crear usuario'}
            </button>
          </form>
        </div>

        {/* Filtros / toolbar */}
        <div className="page-toolbar" style={{ marginBottom: 12 }}>
          <div className="input-wrap" style={{ flex: 1 }}>
            <span className="icon" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.6"/>
                <path d="M21 21l-4.2-4.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
              </svg>
            </span>
            <input
              ref={searchRef}
              className="input icon-left"
              placeholder="Buscar por usuario…  (/ para buscar)"
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              aria-label="Buscar por usuario"
            />
          </div>

          <label className="field">
            <select
              className="select"
              value={role}
              onChange={(e)=>{ setRole(e.target.value as 'ALL' | Role); setPage(1); }}
              style={{minWidth:200}}
            >
              <option value="ALL">Todos los roles</option>
              <option value="ADMIN">ADMIN</option>
              <option value="OPERADOR">OPERADOR</option>
            </select>
          </label>

          {hasFilters && (
            <button className="btn btn-outline" onClick={clearFilters} title="Limpiar filtros (Esc)">
              Limpiar
            </button>
          )}

          <span className="chip" title="Usuarios totales">Total: {total}</span>
          <span className="chip" title="Cuentas activas">Activos: {activeCount}</span>
        </div>
      </div>

      {/* BODY — tabla */}
      <div className="panel panel--table" style={{ marginBottom: 12 }}>
        <div className="table-wrap">
          <div role="region" aria-label="Acciones del listado">
            <div className="filters-row">
              <span className="muted">Listado:</span>

              <button
                type="button"
                className={`chip ${role === 'ALL' ? 'is-active' : ''}`}
                onClick={() => { setRole('ALL'); setPage(1); }}
                title="Todos los roles"
              >
                Todos
              </button>
              <button
                type="button"
                className={`chip ${role === 'ADMIN' ? 'is-active' : ''}`}
                onClick={() => { setRole('ADMIN'); setPage(1); }}
                title="Sólo ADMIN"
              >
                ADMIN
              </button>
              <button
                type="button"
                className={`chip ${role === 'OPERADOR' ? 'is-active' : ''}`}
                onClick={() => { setRole('OPERADOR'); setPage(1); }}
                title="Sólo OPERADOR"
              >
                OPERADOR
              </button>
            </div>
          </div>

          <div className="table-scroller">
            <table className="table tr-compact --cozy" style={{ tableLayout: 'fixed' }}>
              <colgroup>
                <col style={{ width: '30%' }} />
                <col style={{ width: '14%' }} />
                <col style={{ width: '14%' }} />
                <col style={{ width: '22%' }} />
                <col style={{ width: '20%' }} />
              </colgroup>

              <thead>
                <tr>
                  <th aria-sort="none">
                    <span className="th-wrap">
                      Usuario
                      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden><path d="M7 10l5-5 5 5M7 14l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.6"/></svg>
                    </span>
                  </th>
                  <th aria-sort="none">
                    <span className="th-wrap">
                      Rol
                      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden><path d="M7 10l5-5 5 5M7 14l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.6"/></svg>
                    </span>
                  </th>
                  <th>Activo</th>
                  <th aria-sort="descending">
                    <span className="th-wrap">
                      Creado
                      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden><path d="M7 10l5-5 5 5M7 14l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.6"/></svg>
                    </span>
                  </th>
                  <th className="text-right">Acciones</th>
                </tr>
              </thead>

              <tbody>
                {slice.length > 0 ? slice.map((u) => {
                  const initials = u.username.slice(0, 2).toUpperCase();
                  const created = new Date(u.createdAt).toLocaleString();
                  const active = u.isActive;
                  const dis    = disableRow(u);
                  const switchTitle =
                    isAdminRow(u) ? 'No se puede desactivar un ADMIN'
                    : isSelf(u)   ? 'No puedes desactivarte a ti mismo'
                    : active ? 'Suspender cuenta' : 'Activar cuenta';
                  const delTitle =
                    isAdminRow(u) ? 'No se puede eliminar un ADMIN'
                    : isSelf(u)   ? 'No puedes eliminar tu propia cuenta'
                    : `Eliminar ${u.username}`;

                  return (
                    <tr key={u.id}>
                      <td title={u.username}>
                        <div className="cell-user">
                          <span className="avatar" aria-hidden>{initials}</span>
                          <span className="user-text" title={u.username}>{u.username}</span>
                        </div>
                      </td>

                      <td>
                        <span
                          className={`role-badge ${u.role === 'ADMIN' ? '--admin' : '--operador'}`}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                        >
                          {u.role === 'ADMIN' ? (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
                              <path d="M12 3l7 3v6c0 5-3.5 8-7 9-3.5-1-7-4-7-9V6l7-3z" stroke="currentColor" strokeWidth="1.6"/>
                            </svg>
                          ) : (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
                              <circle cx="8" cy="15" r="5" stroke="currentColor" strokeWidth="1.6"/>
                              <path d="M13 8l7-7" stroke="currentColor" strokeWidth="1.6"/>
                              <circle cx="20" cy="1" r="1" fill="currentColor"/>
                            </svg>
                          )}
                          {u.role}
                        </span>
                      </td>

                      <td>
                        <div className="cell-active">
                          <span className={`status-dot ${active ? '--ok' : '--off'}`} aria-hidden />
                          <button
                            type="button"
                            className="switch"
                            role="switch"
                            aria-checked={u.isActive}
                            aria-label={u.isActive ? 'Cuenta activa' : 'Cuenta suspendida'}
                            title={switchTitle}
                            onClick={() => { if (!dis) toggleActive(u); }}
                            disabled={!!dis}
                          />
                        </div>
                      </td>

                      <td>
                        <span className="cell-date">
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
                            <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.6"/>
                            <path d="M12 8v4l3 2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
                          </svg>
                          {created}
                        </span>
                      </td>

                      <td className="text-right">
                        <div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}>
                          <button className="icon-btn" title="Editar (futuro)" aria-label={`Editar ${u.username}`}>
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" aria-hidden>
                              <path d="M3 21h4l11-11-4-4L3 17v4z"/><path d="M14 7l4 4"/>
                            </svg>
                          </button>
                          <button
                            className="icon-btn danger"
                            title={delTitle}
                            aria-label={`Eliminar ${u.username}`}
                            onClick={() => { if (!dis) askRemove(u); }}
                            disabled={!!dis}
                          >
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" aria-hidden>
                              <path d="M3 6h18"/><path d="M8 6v14a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V6"/>
                              <path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/>
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                }) : (
                  <tr>
                    <td colSpan={5} className="muted text-center" style={{ padding: 24 }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
                          <path d="M3 7a2 2 0 0 1 2-2h6l2 2h6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" stroke="currentColor" strokeWidth="1.6" />
                          <path d="M7 13h10M7 16h7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                        </svg>
                        No hay usuarios {hasFilters ? 'con los filtros actuales' : 'registrados'}.
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* FOOTER */}
      <div className="pager">
        <button className="btn btn-ghost" disabled={page<=1} onClick={()=>setPage(p=>p-1)}>Anterior</button>
        <span className="muted">Página {page} de {pages}</span>
        <button className="btn btn-ghost" disabled={page>=pages} onClick={()=>setPage(p=>p+1)}>Siguiente</button>
      </div>

      {/* Confirmación */}
      <ConfirmDialog
        open={!!confirmRow}
        title="Eliminar usuario"
        description={
          confirmRow
            ? `¿Seguro que deseas eliminar a “${confirmRow.username}”? Esta acción no se puede deshacer.\n` +
              `Rol: ${confirmRow.role} · Creado: ${new Date(confirmRow.createdAt).toLocaleString()}`
            : ''
        }
        confirmText="Eliminar"
        cancelText="Cancelar"
        tone="danger"
        loading={deleting}
        onConfirm={confirmRemove}
        onCancel={()=>!deleting && setConfirmRow(null)}
      />

      {/* ALERTA FLOTANTE */}
      {alert && (
        <Alert
          floating
          position="top-right"
          kind={alert.kind}
          title={alert.title}
          onClose={dismissAlert}
          compact
        >
          {alert.msg}
        </Alert>
      )}
    </section>
  );
}

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  listUsers,
  registerUser,
  setUserActive,
  deleteUserApi,
  type UserRow,
} from '../api/users';

type Role = 'ADMIN' | 'OPERADOR';

export default function AdminUsers() {
  const [rows, setRows] = useState<UserRow[]>([]);
  const [q, setQ] = useState('');
  const [form, setForm] = useState<{ username: string; password: string; role: Role }>({
    username: '',
    password: '',
    role: 'OPERADOR',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      const r = await listUsers();
      setRows(Array.isArray(r) ? r : []);
    } catch (e: any) {
      setError(e.message || 'No se pudieron cargar los usuarios.');
    }
  }

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return rows;
    return rows.filter((r) =>
      r.username.toLowerCase().includes(t) || r.role.toLowerCase().includes(t)
    );
  }, [rows, q]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setOk(null);
    setLoading(true);
    try {
      await registerUser({ ...form });
      setOk('Usuario creado.');
      setForm({ username: '', password: '', role: 'OPERADOR' });
      await load();
    } catch (e: any) {
      setError(e.message || 'No se pudo crear el usuario.');
    } finally {
      setLoading(false);
    }
  }

  async function toggleActive(u: UserRow) {
    setError(null);
    try {
      await setUserActive(u.id, !u.active);
      await load();
    } catch (e: any) {
      setError(e.message || 'No se pudo actualizar el estado del usuario.');
    }
  }

  async function removeUser(u: UserRow) {
    if (!confirm(`Eliminar usuario "${u.username}"? Esta acción no se puede deshacer.`)) return;
    setError(null);
    try {
      await deleteUserApi(u.id);
      await load();
    } catch (e: any) {
      setError(e.message || 'No se pudo eliminar el usuario.');
    }
  }

  return (
    <section className="panel">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <h2>Usuarios (ADMIN)</h2>
        <input
          className="input"
          placeholder="Buscar por usuario o rol…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{ maxWidth: 260 }}
        />
      </div>

      <div style={{ marginTop: 12, display: 'grid', gap: 12 }}>
        <form
          className="form"
          onSubmit={submit}
          style={{ gridTemplateColumns: '1fr 1fr 1fr auto', alignItems: 'center' }}
        >
          <input
            className="input"
            placeholder="Usuario"
            value={form.username}
            onChange={(e) => setForm((s) => ({ ...s, username: e.target.value }))}
          />
          <input
            className="input"
            placeholder="Contraseña"
            type="password"
            value={form.password}
            onChange={(e) => setForm((s) => ({ ...s, password: e.target.value }))}
          />
          <select
            className="input"
            value={form.role}
            onChange={(e) => setForm((s) => ({ ...s, role: e.target.value as Role }))}
          >
            <option value="OPERADOR">OPERADOR</option>
            <option value="ADMIN">ADMIN</option>
          </select>
          <button className="btn btn-primary" disabled={loading} type="submit">
            {loading ? 'Creando…' : 'Crear'}
          </button>
        </form>

        {error && <div className="error">{error}</div>}
        {ok && <div className="badge">{ok}</div>}

        <ul className="list">
          {filtered.map((u) => (
            <li
              key={u.id}
              className="item"
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr auto auto',
                gap: 8,
                alignItems: 'center',
              }}
            >
              <div>
                <div style={{ fontWeight: 700 }}>{u.username}</div>
                <div className="muted">
                  Creado: {new Date(u.createdAt).toLocaleString()}
                </div>
              </div>
              <span className="badge">
                {u.role}
                {!u.active ? ' · inactivo' : ''}
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn" onClick={() => toggleActive(u)}>
                  {u.active ? 'Desactivar' : 'Activar'}
                </button>
                <button className="btn btn-danger" onClick={() => removeUser(u)}>
                  Eliminar
                </button>
              </div>
            </li>
          ))}
          {filtered.length === 0 && (
            <li className="muted">No hay usuarios que coincidan.</li>
          )}
        </ul>
      </div>
    </section>
  );
}

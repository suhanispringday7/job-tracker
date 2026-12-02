import { useEffect, useState, useCallback } from 'react';
import { api } from './api.js';

const STATUSES = ['APPLIED', 'INTERVIEW', 'OFFER', 'REJECTED'];
const label = (s) => s[0] + s.slice(1).toLowerCase();

function AuthForm({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try { onAuth((await api(`/auth/${mode}`, { method: 'POST', body: f })).user); }
    catch (x) { setErr(x); } finally { setBusy(false); }
  };
  const fe = err?.fields || {};
  return (
    <main className="auth">
      <h1>Applog</h1>
      <p className="muted">Keep every application, interview and note in one place.</p>
      <form onSubmit={submit} noValidate>
        {mode === 'register' && <label>Name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />{fe.name && <small className="err">{fe.name}</small>}</label>}
        <label>Email<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />{fe.email && <small className="err">{fe.email}</small>}</label>
        <label>Password<input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />{fe.password && <small className="err">{fe.password}</small>}</label>
        {err && !Object.keys(fe).length && <p className="err" role="alert">{err.message}</p>}
        <button disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}</button>
      </form>
      <button className="link" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setErr(null); }}>
        {mode === 'login' ? 'New here? Create an account' : 'Have an account? Log in'}
      </button>
      <p className="muted small">Demo: demo@example.com / Demo1234!</p>
    </main>
  );
}

function AppForm({ initial, onSave, onCancel }) {
  const [f, setF] = useState(initial || { company: '', role: '', status: 'APPLIED', link: '' });
  const [err, setErr] = useState(null);
  const submit = async (e) => {
    e.preventDefault(); setErr(null);
    try { await onSave(f); } catch (x) { setErr(x); }
  };
  const fe = err?.fields || {};
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="overlay" onClick={onCancel}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit} noValidate>
        <h2>{initial ? 'Edit application' : 'Add application'}</h2>
        <label>Company<input value={f.company} onChange={set('company')} />{fe.company && <small className="err">{fe.company}</small>}</label>
        <label>Role<input value={f.role} onChange={set('role')} />{fe.role && <small className="err">{fe.role}</small>}</label>
        <label>Status<select value={f.status} onChange={set('status')}>{STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></label>
        <label>Job link (optional)<input value={f.link || ''} onChange={set('link')} />{fe.link && <small className="err">{fe.link}</small>}</label>
        {err && !Object.keys(fe).length && <p className="err" role="alert">{err.message}</p>}
        <div className="row"><button type="button" className="ghost" onClick={onCancel}>Cancel</button><button>Save</button></div>
      </form>
    </div>
  );
}

function Card({ a, onEdit, onDelete, onChanged }) {
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const addNote = async (e) => {
    e.preventDefault(); setErr('');
    try { await api(`/applications/${a.id}/notes`, { method: 'POST', body: { text } }); setText(''); onChanged(); }
    catch (x) { setErr(x.fields?.text || x.message); }
  };
  return (
    <li className="card">
      <div className="top"><div><h3>{a.company}</h3><p>{a.role}</p></div><span className={`pill ${a.status}`}>{label(a.status)}</span></div>
      {a.link && <a href={a.link} target="_blank" rel="noreferrer">View posting</a>}
      <ul className="notes">{a.notes.map((n) => <li key={n.id}>{n.text}<button className="x" aria-label="Delete note" onClick={async () => { await api(`/notes/${n.id}`, { method: 'DELETE' }); onChanged(); }}>×</button></li>)}</ul>
      <form className="row" onSubmit={addNote}><input placeholder="Add a note" value={text} onChange={(e) => setText(e.target.value)} /><button className="ghost">Add</button></form>
      {err && <small className="err">{err}</small>}
      <div className="row end"><button className="ghost" onClick={() => onEdit(a)}>Edit</button><button className="ghost danger" onClick={() => onDelete(a)}>Delete</button></div>
    </li>
  );
}

function Dashboard({ user, onLogout }) {
  const [q, setQ] = useState(''); const [status, setStatus] = useState(''); const [sort, setSort] = useState('newest'); const [page, setPage] = useState(1);
  const [data, setData] = useState(null); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const [form, setForm] = useState(null); // null | {} | application
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setData(await api(`/applications?${new URLSearchParams({ q, status, sort, page })}`)); }
    catch (x) { x.status === 401 ? onLogout() : setError(x.message); } finally { setLoading(false); }
  }, [q, status, sort, page, onLogout]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  const save = async (f) => {
    const body = { company: f.company, role: f.role, status: f.status, link: f.link || '' };
    await (f.id ? api(`/applications/${f.id}`, { method: 'PUT', body }) : api('/applications', { method: 'POST', body }));
    setForm(null); load();
  };
  const del = async (a) => { if (confirm(`Delete ${a.company}?`)) { await api(`/applications/${a.id}`, { method: 'DELETE' }); load(); } };
  return (
    <>
      <header><strong>Applog</strong><span className="muted">{user.name}</span><button className="ghost" onClick={async () => { await api('/auth/logout', { method: 'POST' }); onLogout(); }}>Log out</button></header>
      <main className="dash">
        <div className="filters">
          <input placeholder="Search company or role" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select>
          <select value={sort} onChange={(e) => setSort(e.target.value)}><option value="newest">Newest</option><option value="oldest">Oldest</option><option value="company">Company A–Z</option></select>
          <button onClick={() => setForm({})}>Add application</button>
        </div>
        {loading && <p className="muted">Loading applications…</p>}
        {error && <p className="err" role="alert">{error} <button className="link" onClick={load}>Retry</button></p>}
        {!loading && !error && data?.items.length === 0 && <p className="empty">{q || status ? 'No applications match your filters.' : 'No applications yet. Add your first one.'}</p>}
        {!error && <ul className="grid">{data?.items.map((a) => <Card key={a.id} a={a} onEdit={setForm} onDelete={del} onChanged={load} />)}</ul>}
        {data && data.pages > 1 && <nav className="row pager"><button className="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {data.page} of {data.pages}</span><button className="ghost" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button></nav>}
      </main>
      {form && <AppForm initial={form.id ? form : null} onSave={save} onCancel={() => setForm(null)} />}
    </>
  );
}

export default function App() {
  const [user, setUser] = useState(undefined);
  useEffect(() => { api('/auth/me').then((d) => setUser(d.user)).catch(() => setUser(null)); }, []);
  const out = useCallback(() => setUser(null), []);
  if (user === undefined) return <p className="muted center">Loading…</p>;
  return user ? <Dashboard user={user} onLogout={out} /> : <AuthForm onAuth={setUser} />;
}

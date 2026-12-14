import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAction } from '../lib/hooks.js';
import { Button, Field, Notice, Thinking } from '../components/ui.jsx';
import { date } from '../lib/format.js';

const KEY = 'fluke.admin';
const BASE = `/${import.meta.env.VITE_ADMIN_PATH}`;
const call = (path, options) => api(`${BASE}${path}`, { ...options, token: sessionStorage.getItem(KEY) });

function Login({ onDone }) {
  const [password, setPassword] = useState('');
  const { busy, error, run } = useAction();
  return (
    <form
      className="panel auth-card"
      style={{ margin: '12vh auto' }}
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const { token } = await api(`${BASE}/login`, { method: 'POST', body: { password }, token: null });
          sessionStorage.setItem(KEY, token);
          onDone();
        });
      }}
    >
      <h1>Password</h1>
      <Field label="Admin password">
        <input type="password" autoFocus required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      <Notice>{error}</Notice>
      <Button type="submit" busy={busy}>
        Continue
      </Button>
    </form>
  );
}

const TABS = [
  ['reported', 'Reported'],
  ['new', 'New'],
  ['approved', 'Approved'],
];

/** Approved questions become clean examples for training. Rejected ones are retired. */
function Review({ onLogout }) {
  const [filter, setFilter] = useState('reported');
  const [data, setData] = useState(null);
  const { busy, error, run, setError } = useAction();

  const load = useCallback(async () => {
    try {
      setData(await call(`/questions?filter=${filter}`));
    } catch (err) {
      if (err.status === 401) onLogout();
      else setError(err.message);
    }
  }, [filter, onLogout, setError]);
  useEffect(() => {
    load();
  }, [load]);

  const act = (id, verb) =>
    run(async () => {
      await call(`/questions/${id}/${verb}`, { method: 'POST' });
      await load();
    });

  const download = () =>
    run(async () => {
      const res = await fetch(`${import.meta.env.VITE_API_URL || '/api'}${BASE}/export`, {
        headers: { Authorization: `Bearer ${sessionStorage.getItem(KEY)}` },
      });
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      if (!blob.size) throw new Error('Nothing to export yet. Approve some questions first.');
      const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'fluke-approved.jsonl' });
      link.click();
      URL.revokeObjectURL(link.href);
    });

  return (
    <section>
      <div className="split">
        <h2>Review questions</h2>
        <Button variant="ghost" onClick={download} disabled={busy}>
          Export approved ({data?.counts.approved ?? 0})
        </Button>
      </div>
      <div className="chips">
        {TABS.map(([key, label]) => (
          <button key={key} type="button" className={`chip ${filter === key ? 'chip-on' : ''}`} onClick={() => setFilter(key)}>
            {label} {data ? `(${data.counts[key]})` : ''}
          </button>
        ))}
      </div>
      <Notice>{error}</Notice>
      {data && !data.questions.length && <p className="muted">Nothing here.</p>}
      {data?.questions.map((q) => (
        <div key={q.id} className="panel">
          <strong>{q.text}</strong>
          {q.options.map((o, i) => (
            <div key={o} className={`option ${i === q.answerIndex ? 'option-right' : ''}`}>
              <span>{'ABCD'[i]}</span>
              {o}
            </div>
          ))}
          <p className="muted">{q.explanation}</p>
          {q.reasons.map((r, i) => (
            <Notice key={i} tone="warn">
              Reported: {r}
            </Notice>
          ))}
          <div className="split">
            <span className="muted">
              {q.topic}, {q.level}
            </span>
            <span>
              {filter !== 'approved' && (
                <Button variant="ghost" disabled={busy} onClick={() => act(q.id, 'approve')}>
                  Approve
                </Button>
              )}{' '}
              <Button variant="danger" disabled={busy} onClick={() => act(q.id, 'reject')}>
                Reject
              </Button>
            </span>
          </div>
        </div>
      ))}
    </section>
  );
}

function Notes({ onLogout }) {
  const [data, setData] = useState(null);
  const [subject, setSubject] = useState('');
  const [title, setTitle] = useState('');
  const [file, setFile] = useState(null);
  const { busy, error, run, setError } = useAction();

  const load = useCallback(async () => {
    try {
      const next = await call('/notes');
      setData(next);
      setSubject((s) => s || next.subjects[0]?.key || '');
    } catch (err) {
      if (err.status === 401) onLogout();
      else setError(err.message);
    }
  }, [onLogout, setError]);

  useEffect(() => {
    load();
  }, [load]);

  // Keep refreshing while any note is still being processed.
  const working = data?.notes.some((n) => n.status === 'processing');
  useEffect(() => {
    if (!working) return undefined;
    const id = setInterval(load, 2000);
    return () => clearInterval(id);
  }, [working, load]);

  const upload = (e) => {
    e.preventDefault();
    run(async () => {
      const body = new FormData();
      body.append('subject', subject);
      if (title.trim()) body.append('title', title.trim());
      body.append('file', file);
      await call('/notes', { method: 'POST', body });
      setFile(null);
      setTitle('');
      e.target.reset();
      await load();
    });
  };
  const remove = (note) => {
    if (!window.confirm(`Delete "${note.title}" and its stored chunks?`)) return;
    run(async () => {
      await call(`/notes/${note.id}`, { method: 'DELETE' });
      await load();
    });
  };

  if (!data) return <Thinking label="Loading" />;
  const name = (key) => data.subjects.find((s) => s.key === key)?.name || key;
  return (
    <>
      <div className="split">
        <h1>Training notes</h1>
        <Button variant="ghost" onClick={onLogout}>
          Log out
        </Button>
      </div>
      <p className="muted">These notes are stored for training only. Users can never see or download them.</p>
      {!data.embeddings && <Notice tone="warn">Embeddings are off, so notes are stored but not indexed yet. Set EMBEDDINGS_PROVIDER in the backend .env.</Notice>}

      <form className="panel" onSubmit={upload}>
        <h2>Add notes</h2>
        <div className="grid-2">
          <Field label="Subject">
            <select value={subject} onChange={(e) => setSubject(e.target.value)} className="select">
              {data.subjects.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Title (optional)">
            <input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
          </Field>
        </div>
        <Field label="File (PDF, DOCX, MD or TXT, up to 10 MB)">
          <input type="file" required accept=".pdf,.docx,.md,.txt" onChange={(e) => setFile(e.target.files[0])} />
        </Field>
        <Notice>{error}</Notice>
        <Button type="submit" busy={busy} disabled={!file}>
          Upload notes
        </Button>
      </form>

      <h2>Uploaded</h2>
      {!data.notes.length && <p className="muted">Nothing uploaded yet.</p>}
      <ul className="rows">
        {data.notes.map((n) => (
          <li key={n.id}>
            <div className="note-row">
              <span>
                <strong>{n.title}</strong>
                <br />
                <span className="muted">
                  {name(n.subject)}, {n.chunkCount} pieces, {date(n.createdAt)}
                </span>
                {n.error && <Notice>{n.error}</Notice>}
              </span>
              <span className="muted">{n.status === 'ready' ? (n.embedded ? 'Ready' : 'Stored') : n.status === 'processing' ? 'Processing' : 'Failed'}</span>
              <button type="button" className="link" onClick={() => remove(n)}>
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
      <Review onLogout={onLogout} />
    </>
  );
}

export default function Admin() {
  const [authed, setAuthed] = useState(Boolean(sessionStorage.getItem(KEY)));
  const logout = useCallback(() => {
    sessionStorage.removeItem(KEY);
    setAuthed(false);
  }, []);
  return <main className="main" style={{ margin: '0 auto' }}>{authed ? <Notes onLogout={logout} /> : <Login onDone={() => setAuthed(true)} />}</main>;
}

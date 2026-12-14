import { useState } from 'react';
import { motion } from 'motion/react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useAction, useLoad } from '../lib/hooks.js';
import { Button, Field, Notice, PageHead, Thinking } from '../components/ui.jsx';

function ResumeCard() {
  const { data, setData, loading, error: loadError } = useLoad('/resume', { optional: true });
  const { busy, error, run } = useAction();
  const [over, setOver] = useState(false);
  const [warning, setWarning] = useState(null);

  const upload = (file) => {
    if (!file) return;
    run(async () => {
      const body = new FormData();
      body.append('resume', file);
      const result = await api('/resume', { method: 'POST', body });
      setWarning(result.warning || null);
      setData(result);
    });
  };
  const reparse = () =>
    run(async () => {
      setData(await api('/resume/reparse', { method: 'POST' }));
      setWarning(null);
    });

  const parsed = data?.parsed;
  return (
    <section className="panel">
      <h2>Resume</h2>
      {busy ? (
        <Thinking label="Reading your resume" />
      ) : (
        <label
          className={`drop ${over ? 'drop-over' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            upload(e.dataTransfer.files[0]);
          }}
        >
          <input type="file" accept=".pdf,.docx,.txt" onChange={(e) => upload(e.target.files[0])} />
          <strong>{data ? `Replace ${data.fileName}` : 'Drop your resume here or click to choose'}</strong>
          <span className="muted">PDF, DOCX or TXT, up to 5 MB</span>
        </label>
      )}
      <Notice>{error || loadError}</Notice>
      <Notice tone="warn">{warning}</Notice>
      {data && !parsed && !busy && (
        <Button variant="ghost" onClick={reparse}>
          Read it again with AI
        </Button>
      )}
      {!loading && parsed && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <p>{parsed.summary}</p>
          <div className="chips">
            {parsed.skills.map((s, i) => (
              <motion.span key={s} className="tag" initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.03 }}>
                {s}
              </motion.span>
            ))}
          </div>
          {parsed.projects.map((p) => (
            <div key={p.name}>
              <h3>{p.name}</h3>
              <p className="muted">{p.description}</p>
            </div>
          ))}
        </motion.div>
      )}
    </section>
  );
}

function DeleteAccount() {
  const { logout } = useAuth();
  const [password, setPassword] = useState('');
  const { busy, error, run } = useAction();
  const remove = (e) => {
    e.preventDefault();
    if (!window.confirm('Delete your account, resume, interviews, roadmaps and test history? This cannot be undone.')) return;
    run(async () => {
      await api('/me', { method: 'DELETE', body: { password } });
      logout();
    });
  };
  return (
    <form className="panel" onSubmit={remove}>
      <h2>Delete account</h2>
      <p className="muted">This removes everything stored for you. Enter your password to confirm.</p>
      <Field label="Password">
        <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      <Notice>{error}</Notice>
      <Button type="submit" variant="danger" busy={busy}>
        Delete my account
      </Button>
    </form>
  );
}

export default function Profile() {
  const { user, setUser } = useAuth();
  const { busy, error, run } = useAction();
  const [saved, setSaved] = useState(false);
  const p = user.profile || {};
  const [form, setForm] = useState({
    name: user.name,
    targetRole: p.targetRole || '',
    college: p.college || '',
    graduationYear: p.graduationYear || '',
    hoursPerWeek: p.hoursPerWeek || '',
    bio: p.bio || '',
  });
  const set = (key) => (e) => {
    setSaved(false);
    setForm({ ...form, [key]: e.target.value });
  };

  const save = (e) => {
    e.preventDefault();
    run(async () => {
      const body = { ...form };
      for (const key of ['graduationYear', 'hoursPerWeek']) {
        if (body[key] === '') delete body[key];
        else body[key] = Number(body[key]);
      }
      setUser((await api('/me', { method: 'PATCH', body })).user);
      setSaved(true);
    });
  };

  return (
    <>
      <PageHead title="Profile">Fluke uses this to shape questions and plans.</PageHead>
      <div className="grid-2 grid-top">
        <form className="panel" onSubmit={save}>
          <h2>About you</h2>
          <Field label="Name">
            <input required minLength={2} value={form.name} onChange={set('name')} />
          </Field>
          <Field label="Target role">
            <input value={form.targetRole} onChange={set('targetRole')} placeholder="SDE intern" />
          </Field>
          <Field label="College">
            <input value={form.college} onChange={set('college')} />
          </Field>
          <Field label="Graduation year">
            <input type="number" min={2000} max={2100} value={form.graduationYear} onChange={set('graduationYear')} />
          </Field>
          <Field label="Free hours per week">
            <input type="number" min={1} max={100} value={form.hoursPerWeek} onChange={set('hoursPerWeek')} />
          </Field>
          <Field label="Short bio">
            <textarea rows={3} maxLength={500} value={form.bio} onChange={set('bio')} />
          </Field>
          <Notice>{error}</Notice>
          <Notice tone="good">{saved && 'Profile saved'}</Notice>
          <Button type="submit" busy={busy}>
            Save profile
          </Button>
        </form>
        <ResumeCard />
      </div>
      <DeleteAccount />
    </>
  );
}

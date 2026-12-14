import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useAction, useLoad } from '../lib/hooks.js';
import { Button, Field, Notice, PageHead, Thinking } from '../components/ui.jsx';
import { date, ROUND_NAMES } from '../lib/format.js';

export default function Interviews() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const list = useLoad('/interviews');
  const { busy, error, run } = useAction();
  const [role, setRole] = useState(user.profile?.targetRole || '');
  const [rounds, setRounds] = useState({ technical: 3, hr: 1, behavioural: 1, new_thinking: 1 });
  const total = Object.values(rounds).reduce((a, b) => a + b, 0);

  const change = (key, delta) => setRounds((r) => ({ ...r, [key]: Math.min(5, Math.max(0, r[key] + delta)) }));
  const start = (e) => {
    e.preventDefault();
    run(async () => {
      const interview = await api('/interviews', { method: 'POST', body: { targetRole: role, rounds } });
      navigate(`/interview/${interview.id}`);
    });
  };

  if (busy) return <Thinking label="Your interviewer is reading your resume" />;

  return (
    <>
      <PageHead title="Mock interview">Weak answers get up to two follow-ups before moving on.</PageHead>
      <form className="panel" onSubmit={start}>
        <Field label="Role you are interviewing for">
          <input required minLength={2} value={role} onChange={(e) => setRole(e.target.value)} placeholder="SDE intern" />
        </Field>
        <div className="steppers">
          {Object.entries(ROUND_NAMES).map(([key, name]) => (
            <div key={key} className={`stepper ${rounds[key] ? 'stepper-on' : ''}`}>
              <span>{name}</span>
              <div>
                <button type="button" aria-label={`Fewer ${name} questions`} onClick={() => change(key, -1)}>
                  −
                </button>
                <strong className="num">{rounds[key]}</strong>
                <button type="button" aria-label={`More ${name} questions`} onClick={() => change(key, 1)}>
                  +
                </button>
              </div>
            </div>
          ))}
        </div>
        <Notice>{error}</Notice>
        {error?.includes('resume') && <Link to="/profile">Upload your resume</Link>}
        <Button type="submit" disabled={!total}>
          Start interview ({total} {total === 1 ? 'question' : 'questions'})
        </Button>
      </form>

      <Notice>{list.error}</Notice>
      {list.data?.interviews.length > 0 && (
        <section>
          <h2>Past interviews</h2>
          <ul className="rows">
            {list.data.interviews.map((i) => (
              <li key={i.id}>
                <Link to={`/interview/${i.id}`}>
                  <span>{i.targetRole}</span>
                  <span className="muted">{date(i.createdAt)}</span>
                  <strong className="num">{i.overallScore === null ? 'Continue' : `${i.overallScore}/10`}</strong>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

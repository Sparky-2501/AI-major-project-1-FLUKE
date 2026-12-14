import { useState } from 'react';
import { motion } from 'motion/react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useAction, useLoad } from '../lib/hooks.js';
import { Bar, Button, Field, Notice, PageHead, Thinking } from '../components/ui.jsx';
import { date } from '../lib/format.js';

const NEXT = { todo: 'in_progress', in_progress: 'done', done: 'todo' };
const STATUS = { todo: 'To do', in_progress: 'In progress', done: 'Done' };

function CreateForm({ onCreate, busy, error }) {
  const { user } = useAuth();
  const [form, setForm] = useState({
    targetRole: user.profile?.targetRole || '',
    months: 3,
    hoursPerWeek: user.profile?.hoursPerWeek || 10,
  });
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  return (
    <form
      className="panel"
      onSubmit={(e) => {
        e.preventDefault();
        onCreate({ targetRole: form.targetRole, months: Number(form.months), hoursPerWeek: Number(form.hoursPerWeek) });
      }}
    >
      <h2>New roadmap</h2>
      <div className="grid-3">
        <Field label="Target role">
          <input required minLength={2} value={form.targetRole} onChange={set('targetRole')} />
        </Field>
        <Field label="Months available">
          <input type="number" required min={1} max={12} value={form.months} onChange={set('months')} />
        </Field>
        <Field label="Hours per week">
          <input type="number" required min={1} max={80} value={form.hoursPerWeek} onChange={set('hoursPerWeek')} />
        </Field>
      </div>
      <Notice>{error}</Notice>
      <Button type="submit" busy={busy}>
        Create roadmap
      </Button>
    </form>
  );
}

export default function Roadmap() {
  const list = useLoad('/roadmaps');
  const { busy, error, run } = useAction();
  const [adding, setAdding] = useState(false);
  const roadmap = list.data?.roadmaps[0];

  const create = (body) =>
    run(async () => {
      await api('/roadmaps', { method: 'POST', body });
      setAdding(false);
      list.reload();
    });

  const cycle = (task) =>
    run(async () => {
      const updated = await api(`/roadmaps/${roadmap.id}/tasks/${task._id}`, {
        method: 'PATCH',
        body: { status: NEXT[task.status] },
      });
      list.setData({ roadmaps: [updated, ...list.data.roadmaps.slice(1)] });
    });

  if (list.error) return <Notice>{list.error}</Notice>;
  if (!list.data) return <Thinking label="Loading your roadmap" />;

  return (
    <>
      <PageHead title="Roadmap">Select a task’s status to move it forward.</PageHead>
      {busy && !roadmap && <Thinking label="Planning your months" />}
      {busy && adding && <Thinking label="Planning your months" />}
      {(!roadmap || adding) && !busy && <CreateForm onCreate={create} busy={busy} error={error} />}
      {roadmap && !adding && (
        <>
          <section className="panel">
            <div className="split">
              <h2>{roadmap.targetRole}</h2>
              <Button variant="ghost" onClick={() => setAdding(true)}>
                Make a new roadmap
              </Button>
            </div>
            <Bar percent={roadmap.progress.percent} low={0} />
            <p className="muted">
              {roadmap.progress.doneTasks} of {roadmap.progress.totalTasks} tasks done
              {roadmap.progress.overdueTasks > 0 && `, ${roadmap.progress.overdueTasks} overdue`}
            </p>
            <Notice>{error}</Notice>
          </section>
          <ol className="timeline">
            {roadmap.months.map((month, i) => (
              <motion.li key={month._id} initial={{ opacity: 0, x: 30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}>
                <h3>
                  Month {i + 1}: {month.title}
                </h3>
                <p className="muted">
                  {date(month.startDate)} to {date(month.endDate)}. {month.focus}
                </p>
                <ul className="tasks">
                  {month.tasks.map((task) => (
                    <li key={task._id} className={`task task-${task.status}`}>
                      <motion.button type="button" whileTap={{ scale: 0.92 }} onClick={() => cycle(task)} disabled={busy}>
                        {STATUS[task.status]}
                      </motion.button>
                      <div>
                        <strong>{task.title}</strong>
                        <p className="muted">{task.description}</p>
                        <small className="muted">
                          {task.type}, {task.estimatedHours} hours, due {date(task.dueDate)}
                        </small>
                      </div>
                    </li>
                  ))}
                </ul>
              </motion.li>
            ))}
          </ol>
        </>
      )}
    </>
  );
}

import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api.js';
import { useAction, useLoad } from '../lib/hooks.js';
import { Button, Chip, Notice, Thinking } from './ui.jsx';

const Slider = ({ label, value, set, min, max, step = 1, unit }) => (
  <label className="slider">
    <span>
      {label} <strong className="num">{value}</strong> {unit}
    </span>
    <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} />
  </label>
);

export default function ExamSetup({ kind, initial = [] }) {
  const { data, error: loadError } = useLoad('/topics');
  const [topics, setTopics] = useState(initial);
  const [level, setLevel] = useState('easy');
  const [count, setCount] = useState(10);
  const [minutes, setMinutes] = useState(15);
  const { busy, error, run } = useAction();
  const navigate = useNavigate();

  if (loadError) return <Notice>{loadError}</Notice>;
  if (!data) return null;
  if (busy) return <Thinking label="Preparing your questions" />;

  const toggle = (key) => setTopics((t) => (t.includes(key) ? t.filter((x) => x !== key) : [...t, key]));
  const start = () =>
    run(async () => {
      const exam = await api('/exams', { method: 'POST', body: { kind, topics, level, count, durationMinutes: minutes } });
      navigate(`/exam/${exam.id}`, { state: { notes: exam.notes } });
    });

  return (
    <section className="panel">
      <h2>Build your mock test</h2>
      <h3>Topics</h3>
      <div className="chips">
        {Object.entries(data.topics[kind]).map(([key, topic]) => (
          <Chip key={key} selected={topics.includes(key)} onClick={() => toggle(key)}>
            {topic.name}
          </Chip>
        ))}
      </div>
      <h3>Level</h3>
      <div className="chips">
        {data.levels.map((l) => (
          <Chip key={l} selected={level === l} onClick={() => setLevel(l)}>
            {l[0].toUpperCase() + l.slice(1)}
          </Chip>
        ))}
      </div>
      <div className="grid-2">
        <Slider label="Questions:" value={count} set={setCount} min={5} max={50} step={5} />
        <Slider label="Time:" value={minutes} set={setMinutes} min={5} max={180} step={5} unit="minutes" />
      </div>
      <Notice>{error}</Notice>
      <Button onClick={start} disabled={!topics.length}>
        {topics.length ? 'Start test' : 'Pick a topic to start'}
      </Button>
    </section>
  );
}

export function ExamHistory({ kind }) {
  const { data } = useLoad('/exams');
  const navigate = useNavigate();
  const items = data?.exams.filter((e) => e.kind === kind) || [];
  if (!items.length) return null;
  return (
    <section>
      <h2>Past tests</h2>
      <ul className="rows">
        {items.slice(0, 8).map((e) => (
          <li key={e.id}>
            <button type="button" onClick={() => navigate(`/exam/${e.id}`)}>
              <span>{e.topics.join(', ')}</span>
              <span className="muted">{e.level}</span>
              <strong className="num">{e.submittedAt ? `${e.scorePercent}%` : 'In progress'}</strong>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

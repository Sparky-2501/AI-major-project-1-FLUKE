import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { api } from '../api.js';
import { useAction, useLoad } from '../lib/hooks.js';
import { Bar, Button, Notice, PageHead, Ring, Thinking } from '../components/ui.jsx';
import { clock } from '../lib/format.js';

function Runner({ exam, notes, onDone }) {
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState(() => exam.questions.map((q) => q.selected));
  const [left, setLeft] = useState(exam.secondsLeft);
  const [saveError, setSaveError] = useState(null);
  const { busy, error, run } = useAction();
  const deadline = useRef(Date.now() + exam.secondsLeft * 1000);
  const spent = useRef(exam.questions.map(() => 0));
  const shownAt = useRef(Date.now());
  const queue = useRef(Promise.resolve()); // saves run one at a time
  const answersRef = useRef(answers);
  const submitted = useRef(false);

  const clockIn = useCallback((index) => {
    spent.current[index] += (Date.now() - shownAt.current) / 1000;
    shownAt.current = Date.now();
  }, []);

  const entry = (index) => ({ index, selected: answersRef.current[index], timeSpentSec: Math.round(spent.current[index]) });

  const submit = useCallback(
    () =>
      run(async () => {
        if (submitted.current) return;
        submitted.current = true;
        try {
          await queue.current;
          const all = answersRef.current.map((_, i) => entry(i));
          onDone(await api(`/exams/${exam.id}/submit`, { method: 'POST', body: { answers: all } }));
        } catch (err) {
          submitted.current = false;
          throw err;
        }
      }),
    [exam.id, onDone, run], // eslint-disable-line react-hooks/exhaustive-deps
  );

  useEffect(() => {
    const id = setInterval(() => {
      const seconds = Math.max(0, Math.round((deadline.current - Date.now()) / 1000));
      setLeft(seconds);
      if (seconds === 0) {
        clearInterval(id);
        clockIn(current);
        submit();
      }
    }, 500);
    return () => clearInterval(id);
  }, [submit, clockIn, current]);

  const go = (index) => {
    clockIn(current);
    setCurrent(index);
  };

  const choose = (option) => {
    clockIn(current);
    const next = answersRef.current.map((a, i) => (i === current ? option : a));
    answersRef.current = next;
    setAnswers(next);
    const body = { answers: [entry(current)] };
    queue.current = queue.current
      .then(() => api(`/exams/${exam.id}/answers`, { method: 'PATCH', body }))
      .then(() => setSaveError(null))
      .catch((err) => setSaveError(`Not saved yet: ${err.message}`));
  };

  const q = exam.questions[current];
  const low = left < 60;
  return (
    <div>
      <header className="exam-head">
        <span>
          Question <strong className="num">{current + 1}</strong> of {exam.questions.length}
        </span>
        <span className={`timer num ${low ? 'timer-low' : ''}`} role="timer">
          {clock(left)}
        </span>
      </header>
      <span className="bar">
        <span className={`bar-fill ${low ? 'bar-low' : ''}`} style={{ width: `${(left / (exam.durationMinutes * 60)) * 100}%` }} />
      </span>
      {notes?.map((n) => (
        <Notice key={n} tone="warn">
          {n}
        </Notice>
      ))}
      <AnimatePresence mode="wait">
        <motion.section key={current} className="panel" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.18 }}>
          <h2 className="mcq">{q.text}</h2>
          {q.options.map((option, i) => (
            <button type="button" key={option} className={`option ${answers[current] === i ? 'option-on' : ''}`} onClick={() => choose(i)}>
              <span>{'ABCD'[i]}</span>
              {option}
            </button>
          ))}
        </motion.section>
      </AnimatePresence>
      <Notice tone="warn">{saveError}</Notice>
      <Notice>{error}</Notice>
      <div className="split">
        <Button variant="ghost" disabled={current === 0} onClick={() => go(current - 1)}>
          Previous
        </Button>
        <Button variant="ghost" disabled={current === exam.questions.length - 1} onClick={() => go(current + 1)}>
          Next
        </Button>
      </div>
      <nav className="palette" aria-label="Jump to question">
        {answers.map((a, i) => (
          <button type="button" key={i} className={`${a !== null ? 'done' : ''} ${i === current ? 'here' : ''}`} onClick={() => go(i)}>
            {i + 1}
          </button>
        ))}
      </nav>
      <Button
        busy={busy}
        onClick={() => {
          clockIn(current);
          submit();
        }}
      >
        Submit test ({answers.filter((a) => a !== null).length} of {answers.length} answered)
      </Button>
    </div>
  );
}

function ReportQuestion({ id }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [done, setDone] = useState(null);
  const { busy, error, run } = useAction();
  if (done) return <Notice tone="good">{done}</Notice>;
  if (!open) {
    return (
      <button type="button" className="link" onClick={() => setOpen(true)}>
        Report this question
      </button>
    );
  }
  return (
    <form
      className="report-form"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => setDone((await api(`/questions/${id}/report`, { method: 'POST', body: { reason } })).message));
      }}
    >
      <input required minLength={3} maxLength={500} aria-label="What is wrong" placeholder="What is wrong with it?" value={reason} onChange={(e) => setReason(e.target.value)} />
      <Button type="submit" variant="ghost" busy={busy}>
        Send report
      </Button>
      <Notice>{error}</Notice>
    </form>
  );
}

function Results({ exam }) {
  const r = exam.result;
  return (
    <>
      <PageHead title="Test results">{exam.topics.join(', ')}</PageHead>
      <section className="rings">
        <Ring value={r.scorePercent} suffix="%" label="Score" />
        <Ring value={r.accuracyPercent} suffix="%" label="Accuracy" />
        <Ring value={r.averageSecondsPerQuestion} max={120} suffix="s" label="Per question" />
      </section>
      <p>
        {r.correct} correct, {r.wrong} wrong, {r.skipped} skipped. Time used: {clock(r.secondsUsed)}.
      </p>
      <section>
        <h2>By topic</h2>
        <ul className="skills">
          {Object.entries(r.byTopic).map(([topic, g]) => (
            <li key={topic}>
              <div>
                <strong>{topic}</strong>
                <span className="num">
                  {g.correct}/{g.total}
                </span>
              </div>
              <Bar percent={g.percent} />
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2>Review</h2>
        {exam.questions.map((q) => (
          <div key={q.index} className="panel">
            <h3 className="mcq">
              {q.index + 1}. {q.text}
            </h3>
            {q.options.map((option, i) => (
              <div key={option} className={`option ${i === q.answerIndex ? 'option-right' : i === q.selected ? 'option-wrong' : ''}`}>
                <span>{'ABCD'[i]}</span>
                {option}
                <em>{i === q.answerIndex ? 'Correct answer' : i === q.selected ? 'Your answer' : ''}</em>
              </div>
            ))}
            <p className="muted">{q.explanation}</p>
            <ReportQuestion id={q.questionId} />
          </div>
        ))}
      </section>
      <Link to={exam.kind === 'cs' ? '/cs' : '/aptitude'} className="btn btn-primary">
        Take another test
      </Link>
    </>
  );
}

export default function ExamRoom() {
  const { id } = useParams();
  const { state } = useLocation();
  const { data, setData, error } = useLoad(`/exams/${id}`);
  if (error) return <Notice>{error}</Notice>;
  if (!data || data.id !== id) return <Thinking label="Loading your test" />;
  return data.submittedAt ? <Results exam={data} /> : <Runner key={data.id} exam={data} notes={state?.notes} onDone={setData} />;
}

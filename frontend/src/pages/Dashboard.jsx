import { Link } from 'react-router';
import { useAuth } from '../auth.jsx';
import { useLoad } from '../lib/hooks.js';
import SonarField from '../components/SonarField.jsx';
import { Notice, Ring } from '../components/ui.jsx';
import { date } from '../lib/format.js';

export default function Dashboard() {
  const { user } = useAuth();
  const resume = useLoad('/resume', { optional: true });
  const interviews = useLoad('/interviews');
  const exams = useLoad('/exams');
  const roadmaps = useLoad('/roadmaps');

  const done = interviews.data?.interviews.filter((i) => i.overallScore !== null) || [];
  const graded = exams.data?.exams.filter((e) => e.submittedAt) || [];
  const average = graded.length ? Math.round(graded.reduce((s, e) => s + e.scorePercent, 0) / graded.length) : 0;
  const roadmap = roadmaps.data?.roadmaps[0];
  const nextTasks = roadmap?.months.flatMap((m) => m.tasks).filter((t) => t.status !== 'done').slice(0, 3) || [];

  const next = !resume.loading && !resume.data
    ? ['/profile', 'Upload your resume', 'The technical round is built from it.']
    : !done.length
      ? ['/interview', 'Take your first mock interview', 'It shows where you stand.']
      : !roadmap
        ? ['/roadmap', 'Turn your report into a roadmap', 'Weak areas get scheduled first.']
        : ['/interview', 'Run another mock interview', 'See whether your weak areas moved.'];

  return (
    <>
      <section className="home-hero">
        <SonarField />
        <div>
          <h1>Hello, {user.name.split(' ')[0]}</h1>
          <p>{next[2]}</p>
          <Link to={next[0]} className="btn btn-primary btn-big">
            {next[1]}
          </Link>
        </div>
      </section>
      <Notice>{interviews.error}</Notice>
      <section className="rings">
        <Ring value={done[0]?.overallScore ?? 0} max={10} label="Last interview" />
        <Ring value={average} suffix="%" label="Test average" />
        <Ring value={roadmap?.progress.percent ?? 0} suffix="%" label="Roadmap done" />
      </section>
      {nextTasks.length > 0 && (
        <section>
          <h2>Up next on your roadmap</h2>
          <ul className="rows">
            {nextTasks.map((t) => (
              <li key={t._id}>
                <Link to="/roadmap">
                  <span>{t.title}</span>
                  <span className="muted">{t.estimatedHours} hours</span>
                  <strong>Due {date(t.dueDate)}</strong>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

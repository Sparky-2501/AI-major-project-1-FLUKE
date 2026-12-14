import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import SonarField from '../components/SonarField.jsx';
import { Logo } from '../components/Layout.jsx';
import { Orb } from '../components/ui.jsx';

// A worked example of the follow-up behaviour, labelled as an example on the page.
const DEMO = [
  { who: 'ai', depth: 0, text: 'How did you stop two warehouses overselling the same item?' },
  { who: 'you', depth: 0, text: 'I used locking in the database.' },
  { who: 'ai', depth: 1, text: 'Which kind of locking? What happens to the second request?' },
  { who: 'you', depth: 1, text: 'Optimistic. A version check fails and it retries.' },
  { who: 'ai', depth: 2, text: 'And when retries keep failing under heavy load?' },
];

const PARTS = [
  ['Mock interview', 'Resume, HR, behavioural and new-thinking rounds, by text or voice.'],
  ['Roadmap', 'Monthly tasks built from your target role, resume and free hours.'],
  ['Aptitude', 'Timed tests where you choose topic, level, length and count.'],
  ['CS core', 'MCQ exams for DSA, OOP, DBMS, OS, CN, React and JavaScript.'],
  ['Content', 'Videos and articles matched to what you got wrong.'],
];

function Demo() {
  const [step, setStep] = useState(1);
  useEffect(() => {
    const id = setTimeout(() => setStep((s) => (s >= DEMO.length ? 1 : s + 1)), step >= DEMO.length ? 5000 : 2100);
    return () => clearTimeout(id);
  }, [step]);
  return (
    <figure className="demo">
      <div className="demo-log">
        <AnimatePresence initial={false}>
          {DEMO.slice(0, step).map((m) => (
            <motion.p
              layout
              key={m.text}
              className={`bubble bubble-${m.who}`}
              style={{ marginLeft: m.depth * 22 }}
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
            >
              {m.text}
            </motion.p>
          ))}
        </AnimatePresence>
      </div>
      <figcaption>Example: a short answer gets a deeper follow-up.</figcaption>
    </figure>
  );
}

export default function Landing() {
  return (
    <div className="landing">
      <SonarField />
      <header className="landing-bar">
        <Logo />
        <Link to="/login" className="btn btn-ghost">
          Log in
        </Link>
      </header>
      <section className="hero">
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
          <h1>Practise until the follow-up doesn’t scare you</h1>
          <p>Fluke reads your resume, interviews you, and keeps digging when an answer is thin.</p>
          <Link to="/signup" className="btn btn-primary btn-big">
            Create your account
          </Link>
          <div className="hero-orb">
            <Orb active />
          </div>
        </motion.div>
        <Demo />
      </section>
      <section className="depths">
        <h2>Everything for placement season in one place</h2>
        <ul>
          {PARTS.map(([name, text], i) => (
            <motion.li
              key={name}
              style={{ marginLeft: `${i * 6}%` }}
              initial={{ opacity: 0, x: -40 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.6 }}
            >
              <h3>{name}</h3>
              <p>{text}</p>
            </motion.li>
          ))}
        </ul>
      </section>
    </div>
  );
}

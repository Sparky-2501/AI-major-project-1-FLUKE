import { useEffect } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';
import Abyss from './Abyss.jsx';

const SCENES = {
  notfound: {
    code: '404',
    title: 'Signal lost',
    text: 'This page drifted out of range. The link may be old, or it never existed.',
    actions: [['Back to home', 'home']],
  },
  crash: {
    code: '500',
    title: 'Something went wrong',
    text: 'Fluke hit an unexpected problem. Anything you already saved is safe.',
    actions: [['Reload page', 'reload'], ['Back to home', 'home', true]],
  },
  ai: {
    code: 'AI',
    title: 'The interviewer went quiet',
    text: 'The AI model is not answering. Your progress is saved. This page reconnects by itself, or you can try again.',
    actions: [['Try again', 'retry']],
  },
  db: {
    code: 'DB',
    title: 'Memory banks unreachable',
    text: 'We cannot reach the database right now. Nothing you did caused this. Reconnecting automatically.',
    actions: [['Try again', 'retry']],
  },
  offline: {
    code: 'OFF',
    title: 'No signal',
    text: 'The server is not responding. Check your connection, or it may be restarting. Reconnecting automatically.',
    actions: [['Try again', 'retry']],
  },
};

/** A small drifting probe: round body, one lens, a blinking antenna. */
function Probe() {
  const x = useSpring(useMotionValue(0), { stiffness: 40, damping: 18 });
  const y = useSpring(useMotionValue(0), { stiffness: 40, damping: 18 });
  useEffect(() => {
    const move = (e) => {
      x.set((e.clientX / window.innerWidth - 0.5) * 36);
      y.set((e.clientY / window.innerHeight - 0.5) * 24);
    };
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, [x, y]);

  return (
    <motion.div className="probe" style={{ x, y }} aria-hidden="true">
      <motion.svg viewBox="0 0 200 200" animate={{ y: [0, -14, 0], rotate: [-5, 3, -5] }} transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}>
        <defs>
          <radialGradient id="body" cx="35%" cy="30%">
            <stop offset="0" stopColor="#2a4690" />
            <stop offset="1" stopColor="#0b1840" />
          </radialGradient>
          <linearGradient id="beam" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#4de1ff" stopOpacity="0.22" />
            <stop offset="1" stopColor="#4de1ff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points="128,104 200,60 200,150" fill="url(#beam)" />
        <line x1="100" y1="46" x2="100" y2="20" stroke="#26407e" strokeWidth="3" />
        <circle cx="100" cy="16" r="5" className="beacon" />
        <path d="M58 112 36 132 62 130Z M142 112 164 132 138 130Z" fill="#14275a" stroke="#26407e" strokeWidth="2" />
        <ellipse cx="100" cy="106" rx="54" ry="48" fill="url(#body)" stroke="#3a5bb0" strokeWidth="2.5" />
        <circle cx="106" cy="104" r="26" fill="#030918" stroke="#4de1ff" strokeWidth="3" />
        <circle cx="114" cy="96" r="6" fill="#4de1ff" opacity="0.85" />
        <path d="M82 150q18 12 36 0" fill="none" stroke="#26407e" strokeWidth="3" strokeLinecap="round" />
      </motion.svg>
    </motion.div>
  );
}

export default function ErrorScene({ kind = 'notfound', onRetry, watching = false }) {
  const scene = SCENES[kind] || SCENES.crash;
  const run = (action) => {
    if (action === 'home') window.location.assign('/');
    else if (action === 'reload') window.location.reload();
    else onRetry?.();
  };

  return (
    <main className="scene" role={kind === 'notfound' ? undefined : 'alert'}>
      <Abyss />
      <div className="scene-body">
        <Probe />
        <div className="scene-text">
          <p className="scene-code" aria-hidden="true">
            {scene.code.split('').map((c, i) => (
              <span key={i} className={kind === 'notfound' && i === 1 ? 'dead' : ''}>
                {c}
              </span>
            ))}
          </p>
          <h1>{scene.title}</h1>
          <p>{scene.text}</p>
          <div className="scene-actions">
            {scene.actions.map(([label, action, ghost]) => (
              <button key={label} type="button" className={`btn ${ghost ? 'btn-ghost' : 'btn-primary'}`} onClick={() => run(action)}>
                {label}
              </button>
            ))}
          </div>
          {watching && (
            <p className="scene-watch">
              <i /> Checking the connection
            </p>
          )}
        </div>
      </div>
    </main>
  );
}

import { useEffect, useState } from 'react';
import { animate, motion } from 'motion/react';

export function Button({ variant = 'primary', busy, children, ...props }) {
  return (
    <button type="button" className={`btn btn-${variant}`} {...props} disabled={busy || props.disabled}>
      {busy && <span className="spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Notice({ tone = 'error', children }) {
  if (!children) return null;
  return (
    <motion.div className={`notice notice-${tone}`} role="status" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}>
      {children}
    </motion.div>
  );
}

/** Used for every wait: a pinging sonar plus how long it has taken, since local models are slow. */
export function Thinking({ label = 'Thinking' }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="thinking" role="status">
      <Orb active />
      <p>{label}</p>
      {seconds >= 5 && <p className="muted">{seconds} seconds. A local model can take a minute or two.</p>}
    </div>
  );
}

export function Orb({ active }) {
  return (
    <span className={`orb ${active ? 'orb-active' : ''}`} aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

export function CountUp({ value, suffix = '' }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const controls = animate(0, value, { duration: 0.9, ease: 'easeOut', onUpdate: setShown });
    return () => controls.stop();
  }, [value]);
  return (
    <span className="num">
      {Number.isInteger(value) ? Math.round(shown) : shown.toFixed(1)}
      {suffix}
    </span>
  );
}

export function Ring({ value, max = 100, size = 132, label, suffix = '' }) {
  const radius = 44;
  const length = 2 * Math.PI * radius;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" role="img" aria-label={`${label}: ${value} of ${max}`}>
        <circle cx="50" cy="50" r={radius} className="ring-track" />
        <motion.circle
          cx="50"
          cy="50"
          r={radius}
          className="ring-value"
          strokeDasharray={length}
          initial={{ strokeDashoffset: length }}
          animate={{ strokeDashoffset: length * (1 - Math.min(value / max, 1)) }}
          transition={{ duration: 1.1, ease: 'easeOut' }}
        />
      </svg>
      <div className="ring-text">
        <strong>
          <CountUp value={value} suffix={suffix} />
        </strong>
        <span>{label}</span>
      </div>
    </div>
  );
}

export function Bar({ percent, low = 60 }) {
  return (
    <span className="bar">
      <motion.span
        className={percent < low ? 'bar-fill bar-low' : 'bar-fill'}
        initial={{ width: 0 }}
        animate={{ width: `${percent}%` }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
      />
    </span>
  );
}

export function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function Chip({ selected, children, ...props }) {
  return (
    <motion.button type="button" className={`chip ${selected ? 'chip-on' : ''}`} aria-pressed={selected} whileTap={{ scale: 0.94 }} {...props}>
      {children}
    </motion.button>
  );
}

export function PageHead({ title, children }) {
  return (
    <header className="page-head">
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </header>
  );
}

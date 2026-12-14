import { useEffect, useState } from 'react';
import { API_BASE } from '../api.js';
import ErrorScene from './ErrorScene.jsx';

// Covers the page while the AI, database or server is down. The page underneath stays mounted,
// so drafts and answers are still there when the problem clears.
const AUTO = { db: (s) => s.db, ai: (s) => s.llm === true && s.db, offline: (s) => s.api };

export default function FatalGate() {
  const [kind, setKind] = useState(null);
  const clear = () => {
    setKind(null);
    window.dispatchEvent(new Event('fluke:recovered')); // lets the session check run again
  };

  useEffect(() => {
    const on = (e) => setKind(e.detail.kind);
    window.addEventListener('fluke:fatal', on);
    return () => window.removeEventListener('fluke:fatal', on);
  }, []);

  useEffect(() => {
    if (!kind || !AUTO[kind]) return undefined;
    const id = setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE}/status`, { cache: 'no-store' });
        if (res.ok && AUTO[kind](await res.json())) clear();
      } catch {
        /* still down */
      }
    }, 5000);
    return () => clearInterval(id);
  }, [kind]);

  return kind ? <ErrorScene kind={kind} watching={Boolean(AUTO[kind])} onRetry={clear} /> : null;
}

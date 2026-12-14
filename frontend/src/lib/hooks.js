import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';

/** GET a path. A 404 can be treated as "nothing yet" with { optional: true }. */
export function useLoad(path, { optional = false } = {}) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    api(path)
      .then((data) => live && setState({ data, error: null, loading: false }))
      .catch((err) => {
        if (!live) return;
        const empty = optional && err.status === 404;
        setState({ data: null, error: empty ? null : err.message, loading: false });
      });
    return () => {
      live = false;
    };
  }, [path, optional, version]);

  const setData = useCallback((data) => setState({ data, error: null, loading: false }), []);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { ...state, setData, reload };
}

/** Wrap a button action with busy and error state. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const run = useCallback(async (action) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, run, setError };
}

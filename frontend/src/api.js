export const API_BASE = import.meta.env.VITE_API_URL || '/api';
const BASE = API_BASE;
const KEY = 'fluke.token';

export const token = {
  get: () => localStorage.getItem(KEY),
  set: (value) => localStorage.setItem(KEY, value),
  clear: () => localStorage.removeItem(KEY),
};

export class ApiError extends Error {
  constructor(status, message, details, code) {
    super(message);
    this.status = status;
    this.details = details;
    this.code = code;
  }
}

/** Tells the app to show a full-screen error page (see FatalGate). */
const fatal = (kind) => window.dispatchEvent(new CustomEvent('fluke:fatal', { detail: { kind } }));
const FATAL_CODES = { db_unavailable: 'db', ai_unavailable: 'ai', server_error: 'crash' };

/** api('/path', { method, body }) — body may be a plain object or FormData. */
export async function api(path, { method = 'GET', body, token: override } = {}) {
  // `token` overrides the user session (used by the admin page; null sends no token).
  const headers = {};
  const bearer = override === undefined ? token.get() : override;
  if (bearer) headers.Authorization = `Bearer ${bearer}`;
  const isForm = body instanceof FormData;
  if (body && !isForm) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(`${BASE}${path}`, { method, headers, body: isForm ? body : body && JSON.stringify(body) });
  } catch {
    fatal('offline');
    throw new ApiError(0, 'Cannot reach the server. Is the backend running?');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (res.ok && data === null) {
    // A 200 that is not JSON means a web host answered instead of our API, usually because
    // VITE_API_URL was missing when the site was built.
    fatal('offline');
    throw new ApiError(0, 'The server did not return data. The site may be pointing at the wrong API address.');
  }
  if (!res.ok) {
    if (res.status === 401 && override === undefined && !path.startsWith('/auth/')) window.dispatchEvent(new Event('fluke:logout'));
    if (FATAL_CODES[data?.code]) fatal(FATAL_CODES[data.code]);
    else if (!data && res.status >= 500) fatal('offline'); // a proxy or host answered instead of our API
    const fields = Array.isArray(data?.details)
      ? data.details.map((d) => (d.field ? `${d.field}: ${d.message}` : d.message || d)).join('. ')
      : '';
    const message = data?.error || 'The server did not respond properly. Is the backend running?';
    throw new ApiError(res.status, fields ? `${message}. ${fields}` : message, data?.details, data?.code);
  }
  return data;
}

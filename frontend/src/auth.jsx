import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, token } from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!token.get());
  const userRef = useRef(null);
  userRef.current = user;

  const logout = useCallback(() => {
    token.clear();
    sessionStorage.clear();
    setUser(null);
  }, []);

  useEffect(() => {
    // Checks the saved token. If the server was down, the token is kept and this runs again once it recovers.
    const check = () => {
      if (!token.get()) return;
      api('/me')
        .then((d) => setUser(d.user))
        .catch(() => {})
        .finally(() => setReady(true));
    };
    const recheck = () => {
      if (token.get() && !userRef.current) check();
    };
    window.addEventListener('fluke:logout', logout);
    window.addEventListener('fluke:recovered', recheck);
    check();
    return () => {
      window.removeEventListener('fluke:logout', logout);
      window.removeEventListener('fluke:recovered', recheck);
    };
  }, [logout]);

  const signIn = async (mode, form) => {
    const data = await api(`/auth/${mode}`, { method: 'POST', body: form });
    token.set(data.token);
    setUser(data.user);
  };

  return <AuthContext.Provider value={{ user, setUser, ready, signIn, logout }}>{children}</AuthContext.Provider>;
}

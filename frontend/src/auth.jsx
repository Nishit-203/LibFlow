import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const clear = () => {
    localStorage.removeItem('lf_token');
    localStorage.removeItem('lf_user');
    setUser(null);
  };

  // Never trust the role kept in localStorage: ask the server who the user really is.
  useEffect(() => {
    const token = localStorage.getItem('lf_token');
    if (!token) { setReady(true); return; }
    let active = true;
    api.get('/auth/me')
      .then((r) => { if (active) setUser(r.data); })
      .catch(() => { if (active) clear(); })
      .finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);

  const save = ({ token, user: next }) => {
    localStorage.setItem('lf_token', token);
    localStorage.setItem('lf_user', JSON.stringify(next));
    setUser(next);
    setReady(true);
    return next;
  };

  const login = async (body) => save((await api.post('/auth/login', body)).data);
  const register = async (body) => save((await api.post('/auth/register', body)).data);

  const logout = async () => {
    // Tell the server to revoke the token so a stolen copy stops working too.
    try { await api.post('/auth/logout'); } catch { /* offline: clear locally anyway */ }
    clear();
  };

  return <Ctx.Provider value={{ user, ready, login, register, logout }}>{children}</Ctx.Provider>;
}

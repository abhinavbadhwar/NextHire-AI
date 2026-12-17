import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api';
import { connectSocket, disconnectSocket } from '../socket';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!localStorage.getItem('nh_token'));

  useEffect(() => {
    if (!localStorage.getItem('nh_token')) return;
    api.get('/auth/me')
      .then(r => { setUser(r.data.user); connectSocket(); })
      .catch(() => localStorage.removeItem('nh_token'))
      .finally(() => setLoading(false));
  }, []);

  const accept = ({ token, user }) => {
    localStorage.setItem('nh_token', token);
    disconnectSocket();
    setUser(user);
    connectSocket();
  };
  const logout = async () => {
    try { await api.post('/auth/logout'); } catch { /* ignore */ }
    localStorage.removeItem('nh_token');
    disconnectSocket();
    setUser(null);
  };

  const updateUser = u => setUser(u);
  return <AuthCtx.Provider value={{ user, loading, accept, logout, updateUser }}>{children}</AuthCtx.Provider>;
}

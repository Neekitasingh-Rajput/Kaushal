// Keeps the signed-in user. The token itself stays in an httpOnly cookie.
import { AuthContext } from './contexts';
import { useEffect, useState } from 'react';
import api from '../services/api';


export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = still checking

  useEffect(() => {
    api.get('/auth/me').then(setUser, () => setUser(null));
  }, []);

  const login = async (email, password) => setUser(await api.post('/auth/login', { email, password }));
  const logout = async () => {
    await api.post('/auth/logout');
    setUser(null);
  };

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}

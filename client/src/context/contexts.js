// Context objects and their hooks, kept apart from the provider components.
import { createContext, useContext } from 'react';

export const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export const ToastContext = createContext(null);
export const useToast = () => useContext(ToastContext);

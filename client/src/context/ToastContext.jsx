// Success and error messages. `run` wraps an action so every button reports its outcome.
import { ToastContext } from './contexts';
import { useCallback, useState } from 'react';
import Icon from '../components/Icon';


export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const show = useCallback((message, type = 'success') => {
    const id = Math.random();
    setToasts((list) => [...list, { id, message, type }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 4500);
  }, []);

  /** Runs an async action; returns true when it worked. */
  const run = useCallback(async (action, success) => {
    try {
      await action();
      if (success) show(success);
      return true;
    } catch (error) {
      show(error.message, 'error');
      return false;
    }
  }, [show]);

  return (
    <ToastContext.Provider value={{ show, run }}>
      {children}
      <div className="toasts" role="status">
        {toasts.map((t) => (
          <div key={t.id} className={`toast-item ${t.type}`}>
            <Icon name={t.type === 'error' ? 'alert' : 'check'} />
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

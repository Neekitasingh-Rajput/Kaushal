// Sends one page-view event per route change. Respects the browser's "Do Not Track" setting.
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/contexts';

function sessionId() {
  try {
    let id = sessionStorage.getItem('kaushal-session');
    if (!id) {
      id = Math.random().toString(36).slice(2) + Date.now().toString(36);
      sessionStorage.setItem('kaushal-session', id);
    }
    return id;
  } catch {
    return `nostore-${Date.now()}`;
  }
}

/** Only the host of an outside website is kept. */
function externalHost() {
  try {
    const { host } = new URL(document.referrer);
    return host === window.location.host ? undefined : host;
  } catch {
    return undefined;
  }
}

export default function usePageTracking() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const ready = user !== undefined; // wait until we know whether someone is signed in

  useEffect(() => {
    if (!ready || navigator.doNotTrack === '1') return;
    // Analytics must never break the page, so failures are ignored.
    api.post('/events', { sessionId: sessionId(), path: pathname, width: window.innerWidth, referrer: externalHost() }).catch(() => {});
  }, [pathname, ready]);
}

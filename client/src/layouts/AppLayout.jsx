// Sidebar, top bar and the page area for signed-in users.
import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router-dom';
import Icon from '../components/Icon';
import Logo from '../components/Logo';
import { useAuth } from '../context/contexts';
import api from '../services/api';
import { NAV } from '../routes/nav';
import { label } from '../utils/format';

export default function AppLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false); // mobile menu
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (user) api.get('/notifications').then((list) => setUnread(list.filter((n) => !n.readAt).length), () => {});
  }, [location.pathname, user]);

  if (user === undefined) return <div className="empty"><div className="spinner-border text-secondary" /></div>;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <Link to="/app" className="brand"><Logo /></Link>
        <nav onClick={(e) => e.target.closest('a') && setOpen(false)}>
          {NAV.map((group) => {
            const items = group.items.filter((i) => i.roles.includes(user.role));
            if (!items.length) return null;
            return (
              <div key={group.section}>
                <h6>{group.section}</h6>
                {items.map((i) => <NavLink key={i.to} to={i.to} end={i.to === '/app'}><Icon name={i.icon} />{i.text}</NavLink>)}
              </div>
            );
          })}
        </nav>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <div className="main">
        <div className="topbar">
          <button className="icon-button menu-button" onClick={() => setOpen(true)} aria-label="Open menu"><Icon name="menu" /></button>
          <span className="spacer" />
          <Link className="icon-button" to="/app/notifications" aria-label={`Notifications, ${unread} unread`}>
            <Icon name="bell" />{unread > 0 && <span className="dot">{unread > 9 ? '9+' : unread}</span>}
          </Link>
          <Link className="who" to="/app/account">
            <span className="avatar">{user.name.split(' ').map((p) => p[0]).slice(0, 2).join('')}</span>
            <span><strong>{user.name}</strong><small>{label(user.role)}</small></span>
          </Link>
          <button className="icon-button" onClick={logout} aria-label="Sign out" title="Sign out"><Icon name="logout" /></button>
        </div>
        <main key={location.pathname} className="content"><Outlet /></main>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import Icon from '../components/Icon';
import Logo from '../components/Logo';
import { useAuth } from '../context/contexts';

// Demo accounts are offered only in development builds.
const DEMO = [['Administrator', 'admin'], ['Trainer', 'trainer'], ['Evaluator', 'evaluator'], ['Employee', 'aarav']];

export default function Login() {
  const { user, login } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/app" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(form.email, form.password);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <div className="auth-side">
        <Link to="/"><Logo /></Link>
        <div>
          <h2>Every skill, a step up.</h2>
          <p>Every lesson read, every attempt and every verified skill adds to a record your team can trust.</p>
        </div>
        <span>Learning and Competency Management</span>
      </div>
      <div className="auth-form">
        <form onSubmit={submit}>
          <h1>Welcome back</h1>
          <p>Sign in to continue.</p>
          {error && <div className="alert alert-danger">{error}</div>}
          <label className="form-label" htmlFor="email">Email</label>
          <input id="email" type="email" className="form-control" required autoComplete="username" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <label className="form-label" htmlFor="password">Password</label>
          <input id="password" type="password" className="form-control" required autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <button className="btn btn-primary w-100" disabled={busy}>{busy ? 'Signing in' : 'Sign in'}</button>
          {import.meta.env.DEV && (
            <div className="demo">
              <span><Icon name="user" size={14} /> Fill a demo account</span>
              {DEMO.map(([text, name]) => (
                <button type="button" key={name} onClick={() => setForm({ email: `${name}@kaushal.local`, password: 'Demo@12345' })}>{text}</button>
              ))}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

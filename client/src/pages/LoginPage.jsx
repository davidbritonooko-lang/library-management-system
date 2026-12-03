import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen } from 'lucide-react';
import api, { getApiError } from '../services/api.js';

export default function LoginPage() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  function update(event) { setForm((current) => ({ ...current, [event.target.name]: event.target.value })); }

  async function submit(event) {
    event.preventDefault(); setError(''); setLoading(true);
    try {
      const { data } = await api.post('/auth/login', form);
      if (!data?.access_token || !data?.user?.id) throw new Error('The server returned an invalid login response.');
      localStorage.setItem('auth_token', data.access_token);
      localStorage.setItem('auth_user', JSON.stringify(data.user));
      window.dispatchEvent(new CustomEvent('reading-list:login', { detail: { userId: data.user.id } }));
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (err) { setError(err.response ? getApiError(err) : (err.message || getApiError(err))); }
    finally { setLoading(false); }
  }

  return <main className="auth-page"><section className="auth-card"><Link to="/" className="auth-brand"><BookOpen size={22} /> open<span>shelf</span></Link><div className="eyebrow"><span className="eyebrow-line" /> WELCOME BACK</div><h1>Sign in to your <em>library.</em></h1><p className="auth-description">Access your saved reading list and library features.</p>
    <form className="auth-form" onSubmit={submit}><label htmlFor="login-email">Email address</label><input id="login-email" name="email" type="email" autoComplete="email" required maxLength={254} value={form.email} onChange={update} /><label htmlFor="login-password">Password</label><input id="login-password" name="password" type="password" autoComplete="current-password" required maxLength={72} value={form.password} onChange={update} />{error && <p className="form-error" role="alert">{error}</p>}<button className="primary-button auth-submit" type="submit" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'} <ArrowRight size={15} /></button></form>
    <p className="auth-switch">New to Open Shelf? <Link to="/register">Create an account</Link></p></section></main>;
}

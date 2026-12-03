import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen } from 'lucide-react';
import api, { getApiError } from '../services/api.js';

export default function RegisterPage() {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  function update(event) { setForm((current) => ({ ...current, [event.target.name]: event.target.value })); }

  async function submit(event) {
    event.preventDefault(); setError(''); setLoading(true);
    try {
      const { data } = await api.post('/auth/register', { ...form, name: form.name.trim(), email: form.email.trim() });
      if (!data?.access_token || !data?.user?.id) throw new Error('The server returned an invalid registration response.');
      localStorage.setItem('auth_token', data.access_token);
      localStorage.setItem('auth_user', JSON.stringify(data.user));
      window.dispatchEvent(new CustomEvent('reading-list:login', { detail: { userId: data.user.id } }));
      navigate('/', { replace: true });
    } catch (err) { setError(err.response ? getApiError(err) : (err.message || getApiError(err))); }
    finally { setLoading(false); }
  }

  return <main className="auth-page"><section className="auth-card"><Link to="/" className="auth-brand"><BookOpen size={22} /> open<span>shelf</span></Link><div className="eyebrow"><span className="eyebrow-line" /> JOIN THE LIBRARY</div><h1>Make room for <em>stories.</em></h1><p className="auth-description">Create an account to keep your reading list with you.</p>
    <form className="auth-form" onSubmit={submit}><label htmlFor="register-name">Full name</label><input id="register-name" name="name" autoComplete="name" required minLength={2} maxLength={100} value={form.name} onChange={update} /><label htmlFor="register-email">Email address</label><input id="register-email" name="email" type="email" autoComplete="email" required maxLength={254} value={form.email} onChange={update} /><label htmlFor="register-password">Password</label><input id="register-password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={form.password} onChange={update} /><p className="field-hint">Use 8–72 characters.</p>{error && <p className="form-error" role="alert">{error}</p>}<button className="primary-button auth-submit" type="submit" disabled={loading}>{loading ? 'Creating account…' : 'Create account'} <ArrowRight size={15} /></button></form>
    <p className="auth-switch">Already registered? <Link to="/login">Sign in</Link></p></section></main>;
}

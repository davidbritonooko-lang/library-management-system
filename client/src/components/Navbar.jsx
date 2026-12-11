import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, LogOut } from 'lucide-react';
import { useReadingList } from '../context/ReadingListContext.jsx';

export default function Navbar() {
  const { count } = useReadingList();
  const navigate = useNavigate();
  let authenticated = false;
  let role = '';
  try {
    authenticated = Boolean(localStorage.getItem('auth_token'));
    role = JSON.parse(localStorage.getItem('auth_user') || 'null')?.role || '';
  } catch { authenticated = false; }

  function logout() {
    try {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('auth_user');
    } catch {
      // Clear the in-memory session navigation even if storage is unavailable.
    }
    window.dispatchEvent(new Event('reading-list:logout'));
    navigate('/');
  }

  return <header className="site-header">
    <Link to="/" className="brand" aria-label="Open Shelf home"><span className="brand-mark"><BookOpen size={21} /></span><span>open<span className="brand-light">shelf</span></span></Link>
    <nav className="header-nav" aria-label="Main navigation"><Link to="/#catalog">Discover</Link><Link to="/#about">About</Link><Link to="/spaces/book">Book a space</Link></nav>
    <div className="header-actions">
      {authenticated && <Link className="header-auth" to="/my-loans">My loans</Link>}
      {authenticated && <Link className="header-auth" to="/my-requests">My requests</Link>}
      {authenticated && <Link className="header-auth" to="/my-waitlist">Waitlist</Link>}
      {role === 'LIBRARIAN' && <Link className="header-auth" to="/admin">Admin</Link>}
      <Link className="reading-list-link" to="/reading-list" aria-label={'Reading list, ' + count + ' books'}><BookOpen size={15} /><span>Reading list</span><span className="reading-list-count">{count}</span></Link>
      {authenticated ? <button className="header-auth" type="button" onClick={logout}><LogOut size={14} /> Sign out</button> : <Link className="header-auth" to="/login">Sign in</Link>}
      <Link className="header-action" to="/#catalog">Explore collection <ArrowRight size={15} /></Link>
    </div>
  </header>;
}

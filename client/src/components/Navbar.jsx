import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, LogOut, Menu, X } from 'lucide-react';
import { useReadingList } from '../context/ReadingListContext.jsx';
import { clearAuthSession, readAuthSession } from '../services/authSession.js';
import '../mobile-navigation.css';

export default function Navbar() {
  const { count } = useReadingList();
  const navigate = useNavigate();
  const { authenticated, role } = readAuthSession();
  const [menuOpen, setMenuOpen] = useState(false);

  function logout() {
    clearAuthSession();
    setMenuOpen(false);
    navigate('/');
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  return <header className="site-header">
    <Link to="/" className="brand" aria-label="Open Shelf home" onClick={closeMenu}><span className="brand-mark"><BookOpen size={21} /></span><span>open<span className="brand-light">shelf</span></span></Link>
    <nav className="header-nav" aria-label="Main navigation"><Link to="/#catalog">Discover</Link><Link to="/#about">About</Link><Link to="/spaces/book">Book a space</Link></nav>
    <div className="header-actions">
      {authenticated && <Link className="header-auth" to="/my-loans">My loans</Link>}
      {authenticated && <Link className="header-auth" to="/my-requests">My requests</Link>}
      {authenticated && <Link className="header-auth" to="/my-waitlist">Waitlist</Link>}
      {role === 'LIBRARIAN' && <Link className="header-auth" to="/admin">Admin</Link>}
      <Link className="reading-list-link" to="/reading-list" aria-label={'Reading list, ' + count + ' books'}><BookOpen size={15} /><span>Reading list</span><span className="reading-list-count">{count}</span></Link>
      {authenticated ? <button className="header-auth" type="button" onClick={logout}><LogOut size={14} /> Sign out</button> : <Link className="header-auth" to="/login">Sign in</Link>}
      <Link className="header-action" to="/#catalog">Explore collection <ArrowRight size={15} /></Link>
      <button className="mobile-menu-toggle" type="button" aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={menuOpen} aria-controls="mobile-navigation" onClick={() => setMenuOpen((open) => !open)}>
        {menuOpen ? <X size={20} /> : <Menu size={20} />}
      </button>
    </div>
    <nav id="mobile-navigation" className="mobile-menu" aria-label="Mobile navigation" hidden={!menuOpen}>
      <Link to="/#catalog" onClick={closeMenu}>Discover</Link>
      <Link to="/#about" onClick={closeMenu}>About</Link>
      <Link to="/spaces/book" onClick={closeMenu}>Book a space</Link>
      {authenticated && <Link to="/my-loans" onClick={closeMenu}>My loans</Link>}
      {authenticated && <Link to="/my-requests" onClick={closeMenu}>My requests</Link>}
      {authenticated && <Link to="/my-waitlist" onClick={closeMenu}>Waitlist</Link>}
      {role === 'LIBRARIAN' && <Link to="/admin" onClick={closeMenu}>Librarian dashboard</Link>}
      {authenticated ? <button type="button" onClick={logout}><LogOut size={15} /> Sign out</button> : <Link to="/login" onClick={closeMenu}>Sign in</Link>}
      <Link to="/#catalog" className="mobile-menu-cta" onClick={closeMenu}>Explore collection <ArrowRight size={15} /></Link>
    </nav>
  </header>;
}

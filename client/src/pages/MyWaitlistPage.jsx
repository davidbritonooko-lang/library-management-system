import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, XCircle } from 'lucide-react';
import { cancelWaitlistEntry, getApiError, getMyWaitlist } from '../services/api.js';

function date(value) {
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(value));
}

export default function MyWaitlistPage() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async (signal) => {
    try {
      const result = await getMyWaitlist(signal);
      setEntries(Array.isArray(result) ? result : []);
    } catch (err) {
      if (err.name !== 'CanceledError' && err.code !== 'ERR_CANCELED') {
        setError(getApiError(err));
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  async function cancel(id) {
    setBusyId(id);
    setError('');
    try {
      const updated = await cancelWaitlistEntry(id);
      setEntries((current) => current.map((entry) => entry.id === id ? { ...entry, ...updated, position: null } : entry));
      const controller = new AbortController();
      await load(controller.signal);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setBusyId('');
    }
  }

  return <main className="feature-page">
    <Link className="back-link" to="/"><ArrowLeft size={15} /> Back to the library</Link>
    <div className="feature-heading">
      <div>
        <div className="eyebrow"><span className="eyebrow-line" /> YOUR ACCOUNT</div>
        <h1>Book <em>waitlist.</em></h1>
        <p>Join the queue for unavailable titles. When a copy is returned, the next patron is moved to the front of the request process.</p>
      </div>
      <Link className="outline-button" to="/">Browse books</Link>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {loading ? <p className="auth-description" role="status">Loading your waitlist…</p> : entries.length === 0 ? (
      <section className="feature-empty">
        <BookOpen size={30} />
        <h2>No waitlist entries</h2>
        <p>When a title is unavailable, join its queue from the borrow page.</p>
        <Link className="primary-button" to="/">Explore books</Link>
      </section>
    ) : <div className="saved-book-list">
      {entries.map((entry) => <article className="saved-book" key={entry.id}>
        <div className="saved-book-cover"><BookOpen size={23} /></div>
        <div className="saved-book-info">
          <span>{entry.status}{entry.position ? ' · Queue position ' + entry.position : ''}</span>
          <h2>{entry.book?.title || 'Library title'}</h2>
          <p>by {entry.book?.author || 'Unknown author'}</p>
          <p>Joined {date(entry.createdAt)}</p>
          {entry.status === 'READY' && <p className="form-notice" role="status">A copy is available. Submit your borrow request now.</p>}
          {entry.status === 'CLAIMED' && <p>Your borrow request is pending librarian approval.</p>}
          {entry.status === 'FULFILLED' && <p>The book was issued. This waitlist entry is complete.</p>}
        </div>
        {['WAITING', 'READY'].includes(entry.status) && (
          <button className="outline-button" type="button" onClick={() => cancel(entry.id)} disabled={busyId === entry.id}>
            <XCircle size={14} /> {busyId === entry.id ? 'Leaving…' : 'Leave queue'}
          </button>
        )}
      </article>)}
    </div>}
  </main>;
}

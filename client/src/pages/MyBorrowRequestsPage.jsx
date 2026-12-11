import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, XCircle } from 'lucide-react';
import { cancelBorrowRequest, getApiError, getMyBorrowRequests } from '../services/api.js';
import { formatDate } from '../utils/dateTime.js';

export default function MyBorrowRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async (signal) => {
    try {
      const result = await getMyBorrowRequests(signal);
      setRequests(Array.isArray(result) ? result : []);
    } catch (err) {
      if (err.name !== 'CanceledError' && err.code !== 'ERR_CANCELED') setError(getApiError(err));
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
      const updated = await cancelBorrowRequest(id);
      setRequests((current) => current.map((request) => request.id === id ? updated : request));
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setBusyId('');
    }
  }

  return <main className="feature-page">
    <Link className="back-link" to="/"><ArrowLeft size={15} /> Back to the library</Link>
    <div className="feature-heading"><div><div className="eyebrow"><span className="eyebrow-line" /> YOUR ACCOUNT</div><h1>Borrow <em>requests.</em></h1><p>Track each request from submission through return.</p></div><Link className="outline-button" to="/">Browse books</Link></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {loading ? <p className="auth-description" role="status">Loading your requests…</p> : requests.length === 0 ? <section className="feature-empty"><BookOpen size={30} /><h2>No borrow requests</h2><p>When you request a book, its approval status will appear here.</p><Link className="primary-button" to="/">Explore books</Link></section> : <div className="saved-book-list">
      {requests.map((request) => <article className="saved-book" key={request.id}>
        <div className="saved-book-cover"><BookOpen size={23} /></div>
        <div className="saved-book-info"><span>{request.status}</span><h2>{request.bookTitle}</h2><p>by {request.bookAuthor}</p><p>Requested {formatDate(request.requestDate, { year: 'numeric', month: 'short', day: 'numeric' })}</p>{request.dueDate && <p>Due {formatDate(request.dueDate, { year: 'numeric', month: 'short', day: 'numeric' })}</p>}{request.status === 'RETURNED' && <p>Fine: {Number(request.fineAmount).toFixed(2)}</p>}</div>
        {['REQUESTED', 'APPROVED'].includes(request.status) && <button className="outline-button" type="button" onClick={() => cancel(request.id)} disabled={busyId === request.id}><XCircle size={14} /> {busyId === request.id ? 'Cancelling…' : 'Cancel request'}</button>}
      </article>)}
    </div>}
  </main>;
}

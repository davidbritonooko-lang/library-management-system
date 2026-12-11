import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { createBorrowRequest, createWaitlistEntry, getApiError, getBook } from '../services/api.js';

export default function BorrowPage() {
  const { id } = useParams();
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [borrowRequest, setBorrowRequest] = useState(null);
  const [waitlistEntry, setWaitlistEntry] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    getBook(id, controller.signal)
      .then(setBook)
      .catch((requestError) => {
        if (requestError.name !== 'CanceledError' && requestError.code !== 'ERR_CANCELED') {
          setError(getApiError(requestError));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id]);

  async function submitBorrowRequest() {
    setSubmitting(true);
    setError('');
    try {
      const result = await createBorrowRequest(id);
      setBorrowRequest(result);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  async function joinWaitlist() {
    setSubmitting(true);
    setError('');
    try {
      const result = await createWaitlistEntry(id);
      setWaitlistEntry(result);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSubmitting(false);
    }
  }
  return (
    <main className="feature-page">
      <Link className="back-link" to={'/books/' + id}>
        <ArrowLeft size={15} /> Back to book
      </Link>
      <section className="booking-card">
        <div className="booking-icon"><BookOpen size={23} /></div>
        <div className="eyebrow"><span className="eyebrow-line" /> LIBRARY BORROWING</div>
        <h1>Borrow a <em>book.</em></h1>
        {loading ? (
          <p className="auth-description" role="status">Loading book details…</p>
        ) : error && !book ? (
          <p className="form-error" role="alert">{error}</p>
        ) : waitlistEntry ? (
          <div className="form-notice" role="status">
            <strong>You joined the waitlist.</strong>
            <p>We’ll move you forward when a copy is returned. Track your queue position on your waitlist page.</p>
            <Link className="text-button" to="/my-waitlist">View my waitlist</Link>
          </div>
        ) : borrowRequest ? (
          <div className="form-notice" role="status">
            <strong>Borrow request submitted.</strong>
            <p>Your request for {book?.title} is awaiting librarian approval.</p>
            <p>You can track its status in your borrow requests.</p>
            <Link className="text-button" to="/my-requests">View my requests</Link>
          </div>
        ) : book ? (
          <>
            <p className="auth-description">
              Request <strong>{book.title}</strong> by {book.author}.
              Each member may hold up to 2 active loans. The loan period is 20 days after issue.
            </p>
            <div className="availability-panel">
              <span className={book.availableCopies > 0 ? 'status-dot' : 'status-dot unavailable'} />
              <div>
                <strong>{book.availableCopies > 0 ? book.availableCopies + ' copies available' : 'Currently unavailable'}</strong>
                <p>A copy is reserved only after a librarian approves and issues the request.</p>
              </div>
            </div>
            <div className="book-facts">
              <div><dt>LOAN PERIOD</dt><dd>20 days</dd></div>
              <div><dt>ACTIVE LOAN LIMIT</dt><dd>2 books</dd></div>
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            {book.availableCopies > 0 ? (
              <button className="primary-button auth-submit" type="button" onClick={submitBorrowRequest} disabled={submitting}>
                {submitting ? 'Submitting request…' : 'Submit borrow request'}
              </button>
            ) : (
              <button className="primary-button auth-submit" type="button" onClick={joinWaitlist} disabled={submitting}>
                {submitting ? 'Joining waitlist…' : 'Join book waitlist'}
              </button>
            )}
          </>
        ) : null}
      </section>
    </main>
  );
}

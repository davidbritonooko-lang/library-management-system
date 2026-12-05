import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, CalendarDays } from 'lucide-react';
import { createBorrow, getApiError, getBook } from '../services/api.js';

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date(value));
}

export default function BorrowPage() {
  const { id } = useParams();
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [loan, setLoan] = useState(null);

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
      const result = await createBorrow(id);
      setLoan(result);
      setBook((current) => current
        ? { ...current, availableCopies: Math.max(0, current.availableCopies - 1) }
        : current);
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
        ) : loan ? (
          <div className="form-notice" role="status">
            <strong>Borrowing confirmed.</strong>
            <p>{book?.title} is now checked out to your account.</p>
            <p>Return by {formatDate(loan.dueAt)} (20-day loan).</p>
            <Link className="text-button" to={'/books/' + id}>Back to book details</Link>
          </div>
        ) : book ? (
          <>
            <p className="auth-description">
              Confirm your request for <strong>{book.title}</strong> by {book.author}.
              Each member may hold up to 2 active loans. The loan period is 20 days.
            </p>
            <div className="availability-panel">
              <span className={book.availableCopies > 0 ? 'status-dot' : 'status-dot unavailable'} />
              <div>
                <strong>{book.availableCopies > 0 ? book.availableCopies + ' copies available' : 'Currently unavailable'}</strong>
                <p>One available copy will be reserved when your request is confirmed.</p>
              </div>
            </div>
            <div className="book-facts">
              <div><dt>LOAN PERIOD</dt><dd>20 days</dd></div>
              <div><dt>ACTIVE LOAN LIMIT</dt><dd>2 books</dd></div>
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button
              className="primary-button auth-submit"
              type="button"
              onClick={submitBorrowRequest}
              disabled={submitting || book.availableCopies < 1}
            >
              {submitting ? 'Submitting request…' : 'Confirm borrowing request'}
              <CalendarDays size={15} />
            </button>
          </>
        ) : null}
      </section>
    </main>
  );
}

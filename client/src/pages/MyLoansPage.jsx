import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, RotateCcw } from 'lucide-react';
import { getApiError, getMyLoans, returnBorrowedBook } from '../services/api.js';

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date(value));
}

export default function MyLoansPage() {
  const [loans, setLoans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [returningId, setReturningId] = useState('');

  const loadLoans = useCallback(async (signal) => {
    setError('');
    try {
      const result = await getMyLoans(signal);
      setLoans(Array.isArray(result) ? result : []);
    } catch (requestError) {
      if (requestError.name !== 'CanceledError' && requestError.code !== 'ERR_CANCELED') {
        setError(getApiError(requestError));
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadLoans(controller.signal);
    return () => controller.abort();
  }, [loadLoans]);

  async function returnBook(loanId) {
    setReturningId(loanId);
    setError('');
    try {
      const returned = await returnBorrowedBook(loanId);
      setLoans((current) => current.map((loan) => loan.id === loanId ? returned : loan));
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setReturningId('');
    }
  }

  const activeLoans = loans.filter((loan) => !loan.returnedAt);
  const isOverdue = (loan) => new Date(loan.dueAt).getTime() < Date.now();

  return (
    <main className="feature-page">
      <Link className="back-link" to="/"><ArrowLeft size={15} /> Back to the library</Link>
      <div className="feature-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" /> YOUR ACCOUNT</div>
          <h1>My <em>loans.</em></h1>
          <p>{activeLoans.length} of 2 active loans · 20 days per loan</p>
        </div>
        <Link className="outline-button" to="/">Browse books</Link>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {loading ? (
        <p className="auth-description" role="status">Loading your borrowing history…</p>
      ) : loans.length === 0 ? (
        <section className="feature-empty">
          <BookOpen size={30} />
          <h2>No loans yet</h2>
          <p>Books you borrow will appear here. You can have up to two active loans at a time.</p>
          <Link className="primary-button" to="/">Explore the collection</Link>
        </section>
      ) : (
        <div className="saved-book-list">
          {loans.map((loan) => {
            const active = !loan.returnedAt;
            const overdue = active && isOverdue(loan);
            return (
              <article className="saved-book" key={loan.id}>
                <div className="saved-book-cover"><BookOpen size={23} /></div>
                <div className="saved-book-info">
                  <span>{loan.book?.genre?.name || 'Library collection'}</span>
                  <h2>{loan.book?.title || 'Book record unavailable'}</h2>
                  <p>by {loan.book?.author || 'Unknown author'}</p>
                  <p>{active ? 'Due ' + formatDate(loan.dueAt) : 'Returned ' + formatDate(loan.returnedAt)}</p>
                  <p className={overdue ? 'form-error' : 'field-hint'}>{overdue ? 'Overdue — please return this book' : active ? 'Active loan · 20-day period' : 'Returned'}</p>
                </div>
                {active && (
                  <div className="saved-book-actions">
                    <button
                      className="outline-button"
                      type="button"
                      onClick={() => returnBook(loan.id)}
                      disabled={returningId === loan.id}
                    >
                      <RotateCcw size={14} /> {returningId === loan.id ? 'Returning…' : 'Return book'}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}

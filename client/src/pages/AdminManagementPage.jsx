import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowLeft, BookOpen, CalendarDays, Plus } from 'lucide-react';
import {
  cancelAdminBooking, createLibrarySpace, getAdminBookings, getAdminBorrowRequests,
  getAdminWaitlist, getApiError, updateAdminBorrowRequest,
} from '../services/api.js';

export default function AdminManagementPage() {
  let user = null;
  try { user = JSON.parse(localStorage.getItem('auth_user') || 'null'); } catch { user = null; }
  const [requests, setRequests] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [waitlist, setWaitlist] = useState([]);
  const [space, setSpace] = useState({ name: '', description: '', capacity: 1 });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async (signal) => {
    try {
      const [requestRows, bookingRows, waitlistRows] = await Promise.all([getAdminBorrowRequests(signal), getAdminBookings(signal), getAdminWaitlist(signal)]);
      setRequests(Array.isArray(requestRows) ? requestRows : []);
      setBookings(Array.isArray(bookingRows) ? bookingRows : []);
      setWaitlist(Array.isArray(waitlistRows) ? waitlistRows : []);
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

  if (user?.role !== 'LIBRARIAN') return <Navigate to="/" replace />;

  async function changeStatus(id, status) {
    setBusyId(id); setError(''); setNotice('');
    try {
      const updated = await updateAdminBorrowRequest(id, status);
      setRequests((current) => current.map((request) => request.id === id ? { ...request, ...updated } : request));
    } catch (err) { setError(getApiError(err)); }
    finally { setBusyId(''); }
  }

  async function cancelBooking(id) {
    setBusyId(id); setError('');
    try {
      const updated = await cancelAdminBooking(id);
      setBookings((current) => current.map((booking) => booking.id === id ? updated : booking));
    } catch (err) { setError(getApiError(err)); }
    finally { setBusyId(''); }
  }

  async function addSpace(event) {
    event.preventDefault(); setError(''); setNotice('');
    try {
      await createLibrarySpace({ ...space, name: space.name.trim(), capacity: Number(space.capacity) });
      setSpace({ name: '', description: '', capacity: 1 });
      setNotice('Study space created.');
    } catch (err) { setError(getApiError(err)); }
  }

  return <main className="feature-page">
    <Link className="back-link" to="/"><ArrowLeft size={15} /> Back to the library</Link>
    <div className="eyebrow"><span className="eyebrow-line" /> LIBRARIAN WORKSPACE</div>
    <h1>Library <em>management.</em></h1>
    {error && <p className="form-error" role="alert">{error}</p>}
    {notice && <p className="form-notice" role="status">{notice}</p>}
    {loading ? <p className="auth-description" role="status">Loading administration data…</p> : <>
      <section className="booking-card">
        <h2><BookOpen size={19} /> Borrow requests</h2>
        {requests.length === 0 ? <p className="auth-description">No requests to review.</p> : <div className="saved-book-list">{requests.map((request) => <article className="saved-book" key={request.id}>
          <div className="saved-book-cover"><BookOpen size={22} /></div>
          <div className="saved-book-info"><span>{request.status} · {request.user?.name || request.user?.email}</span><h3>{request.bookTitle}</h3><p>by {request.bookAuthor}</p><p>Patron: {request.user?.email}</p></div>
          <div className="saved-book-actions">
            {request.status === 'REQUESTED' && <><button className="outline-button" disabled={busyId === request.id} onClick={() => changeStatus(request.id, 'APPROVED')}>Approve</button><button className="outline-button" disabled={busyId === request.id} onClick={() => changeStatus(request.id, 'REJECTED')}>Reject</button></>}
            {request.status === 'APPROVED' && <button className="outline-button" disabled={busyId === request.id} onClick={() => changeStatus(request.id, 'BORROWED')}>Issue book</button>}
            {request.status === 'BORROWED' && new Date(request.dueDate) < new Date() && <button className="outline-button" disabled={busyId === request.id} onClick={() => changeStatus(request.id, 'OVERDUE')}>Mark overdue</button>}
            {['BORROWED', 'OVERDUE'].includes(request.status) && <button className="outline-button" disabled={busyId === request.id} onClick={() => changeStatus(request.id, 'RETURNED')}>Mark returned</button>}
          </div>
        </article>)}</div>}
      </section>
      <section className="booking-card">
        <h2><BookOpen size={19} /> High-demand book waitlist</h2>
        {waitlist.length === 0 ? <p className="auth-description">No active waitlist entries.</p> : <div className="saved-book-list">{waitlist.map((entry, index) => <article className="saved-book" key={entry.id}>
          <div className="saved-book-cover"><BookOpen size={22} /></div>
          <div className="saved-book-info"><span>{entry.status} · Queue #{index + 1}</span><h3>{entry.book?.title}</h3><p>by {entry.book?.author}</p><p>Patron: {entry.user?.name || entry.user?.email}</p></div>
        </article>)}</div>}
      </section>
      <section className="booking-card">
        <h2><CalendarDays size={19} /> Study spaces</h2>
        <form className="auth-form" onSubmit={addSpace}><label htmlFor="space-name">Space name</label><input id="space-name" required minLength={2} value={space.name} onChange={(e) => setSpace((v) => ({ ...v, name: e.target.value }))} /><label htmlFor="space-description">Description</label><input id="space-description" value={space.description} onChange={(e) => setSpace((v) => ({ ...v, description: e.target.value }))} /><label htmlFor="space-capacity">Capacity</label><input id="space-capacity" type="number" min="1" required value={space.capacity} onChange={(e) => setSpace((v) => ({ ...v, capacity: e.target.value }))} /><button className="primary-button auth-submit" type="submit"><Plus size={15} /> Create space</button></form>
      </section>
      <section className="booking-card">
        <h2><CalendarDays size={19} /> All bookings</h2>
        {bookings.length === 0 ? <p className="auth-description">No bookings found.</p> : <div className="saved-book-list">{bookings.map((booking) => <article className="saved-book" key={booking.id}><div className="saved-book-cover"><CalendarDays size={22} /></div><div className="saved-book-info"><span>{booking.status} · {booking.user?.name || booking.user?.email}</span><h3>{booking.space?.name}</h3><p>{new Date(booking.date).toLocaleDateString()} · {new Date(booking.startTime).toISOString().slice(11,16)}–{new Date(booking.endTime).toISOString().slice(11,16)}</p></div>{booking.status === 'CONFIRMED' && <button className="outline-button" disabled={busyId === booking.id} onClick={() => cancelBooking(booking.id)}>Cancel booking</button>}</article>)}</div>}
      </section>
    </>}
  </main>;
}

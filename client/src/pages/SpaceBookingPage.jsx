import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CalendarDays, XCircle } from 'lucide-react';
import {
  cancelSpaceBooking, createSpaceBooking, getApiError, getMyBookings, getSpaces,
} from '../services/api.js';

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(value));
}

function todayString() {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
}

export default function SpaceBookingPage() {
  const [spaces, setSpaces] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [form, setForm] = useState({ spaceId: '', date: todayString(), startTime: '', endTime: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState('');

  const load = useCallback(async (signal) => {
    setError('');
    try {
      const [spaceRows, bookingRows] = await Promise.all([getSpaces(signal), getMyBookings(signal)]);
      setSpaces(Array.isArray(spaceRows) ? spaceRows : []);
      setBookings(Array.isArray(bookingRows) ? bookingRows : []);
      setForm((current) => ({ ...current, spaceId: current.spaceId || spaceRows?.[0]?.id || '' }));
    } catch (requestError) {
      if (requestError.name !== 'CanceledError' && requestError.code !== 'ERR_CANCELED') setError(getApiError(requestError));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setError('');
    setNotice('');
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (form.endTime <= form.startTime) {
      setError('The end time must be later than the start time.');
      return;
    }
    setSubmitting(true);
    try {
      const booking = await createSpaceBooking(form);
      setBookings((current) => [...current, booking].sort((a, b) => new Date(a.date) - new Date(b.date)));
      setNotice('Your space booking is confirmed.');
      setForm((current) => ({ ...current, startTime: '', endTime: '' }));
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  async function cancel(id) {
    setCancellingId(id);
    setError('');
    try {
      const updated = await cancelSpaceBooking(id);
      setBookings((current) => current.map((booking) => booking.id === id ? updated : booking));
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setCancellingId('');
    }
  }

  return <main className="feature-page booking-page">
    <Link className="back-link" to="/"><ArrowLeft size={15} /> Back to the library</Link>
    <div className="booking-card">
      <div className="booking-icon"><CalendarDays size={23} /></div>
      <div className="eyebrow"><span className="eyebrow-line" /> LIBRARY FACILITIES</div>
      <h1>Book a <em>space.</em></h1>
      <p className="auth-description">Choose an available study space and reserve a date and time. Confirmed overlapping bookings are rejected by the server.</p>
      {loading ? <p className="auth-description" role="status">Loading available spaces…</p> : spaces.length === 0 ? <p className="form-notice" role="status">No spaces are currently available. Please check again later.</p> : <form className="auth-form" onSubmit={submit}>
        <label htmlFor="booking-space">Space</label>
        <select id="booking-space" name="spaceId" required value={form.spaceId} onChange={update}>
          {spaces.map((space) => <option key={space.id} value={space.id}>{space.name} · capacity {space.capacity}</option>)}
        </select>
        <label htmlFor="booking-date">Date</label>
        <input id="booking-date" name="date" type="date" min={todayString()} required value={form.date} onChange={update} />
        <div className="time-fields">
          <div><label htmlFor="booking-start">Start time</label><input id="booking-start" name="startTime" type="time" required value={form.startTime} onChange={update} /></div>
          <div><label htmlFor="booking-end">End time</label><input id="booking-end" name="endTime" type="time" required value={form.endTime} onChange={update} /></div>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {notice && <p className="form-notice" role="status">{notice}</p>}
        <button className="primary-button auth-submit" type="submit" disabled={submitting}>{submitting ? 'Booking…' : 'Confirm booking'}</button>
      </form>}
    </div>
    <section className="booking-card booking-history">
      <div className="eyebrow"><span className="eyebrow-line" /> YOUR RESERVATIONS</div>
      <h2>My <em>bookings.</em></h2>
      {bookings.length === 0 ? <p className="auth-description">Your space reservations will appear here.</p> : <div className="saved-book-list">
        {bookings.map((booking) => <article className="saved-book" key={booking.id}>
          <div className="saved-book-cover"><CalendarDays size={22} /></div>
          <div className="saved-book-info">
            <span>{booking.status}</span>
            <h3>{booking.space?.name || 'Study space'}</h3>
            <p>{formatDate(booking.date)} · {new Date(booking.startTime).toISOString().slice(11, 16)}–{new Date(booking.endTime).toISOString().slice(11, 16)}</p>
          </div>
          {booking.status === 'CONFIRMED' && <button className="outline-button" type="button" onClick={() => cancel(booking.id)} disabled={cancellingId === booking.id}><XCircle size={14} /> {cancellingId === booking.id ? 'Cancelling…' : 'Cancel'}</button>}
        </article>)}
      </div>}
    </section>
  </main>;
}

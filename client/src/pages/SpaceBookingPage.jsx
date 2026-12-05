import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CalendarDays } from 'lucide-react';
import { getBookingValidationError } from './bookingValidation.js';

const spaces = ['Study Room 1', 'Study Room 2', 'Group Discussion Room', 'Computer Lab'];

export default function SpaceBookingPage() {
  const [form, setForm] = useState({ space: '', date: '', startTime: '', endTime: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const now = new Date();
  const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setError(''); setNotice('');
  }

  function submit(event) {
    event.preventDefault(); setError(''); setNotice('');
    const validationError = getBookingValidationError(form, today);
    if (validationError) { setError(validationError); return; }
    setNotice('The form is valid. Booking submission is not available because the current API does not expose a space-booking endpoint.');
  }

  return <main className="feature-page booking-page"><Link className="back-link" to="/"><ArrowLeft size={15} /> Back to the library</Link><div className="booking-card"><div className="booking-icon"><CalendarDays size={23} /></div><div className="eyebrow"><span className="eyebrow-line" /> LIBRARY FACILITIES</div><h1>Book a <em>space.</em></h1><p className="auth-description">Choose a space and the time you would like to use it.</p>
    <form className="auth-form" onSubmit={submit}><label htmlFor="booking-space">Space</label><p className="field-hint">Sample space options; live availability is not connected.</p><select id="booking-space" name="space" required value={form.space} onChange={update}><option value="">Select a space</option>{spaces.map((space) => <option key={space} value={space}>{space}</option>)}</select><label htmlFor="booking-date">Date</label><input id="booking-date" name="date" type="date" min={today} required value={form.date} onChange={update} /><div className="time-fields"><div><label htmlFor="booking-start">Start time</label><input id="booking-start" name="startTime" type="time" required value={form.startTime} onChange={update} /></div><div><label htmlFor="booking-end">End time</label><input id="booking-end" name="endTime" type="time" required value={form.endTime} onChange={update} /></div></div>{error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="form-notice" role="status">{notice}</p>}<button className="primary-button auth-submit" type="submit">Review booking details</button></form>
    </div></main>;
}

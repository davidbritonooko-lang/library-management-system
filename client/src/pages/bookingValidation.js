export function getBookingValidationError(form, today) {
  if (!form.space || !form.date || !form.startTime || !form.endTime) {
    return 'Complete every field before continuing.';
  }
  if (form.date < today) return 'Choose today or a future date.';
  if (form.startTime >= form.endTime) return 'The end time must be later than the start time.';
  return '';
}

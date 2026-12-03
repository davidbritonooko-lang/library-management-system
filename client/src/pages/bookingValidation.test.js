import test from 'node:test';
import assert from 'node:assert/strict';
import { getBookingValidationError } from './bookingValidation.js';

const today = '2026-12-03';
const valid = { space: 'Study Room 1', date: today, startTime: '09:00', endTime: '10:00' };

test('booking validation accepts a complete same-day time range', () => {
  assert.equal(getBookingValidationError(valid, today), '');
});

test('booking validation requires every field', () => {
  assert.match(getBookingValidationError({ ...valid, endTime: '' }, today), /every field/i);
});

test('booking validation rejects dates in the past', () => {
  assert.match(getBookingValidationError({ ...valid, date: '2026-12-02' }, today), /future date/i);
});

test('booking validation rejects an end time before or equal to start time', () => {
  assert.match(getBookingValidationError({ ...valid, endTime: '09:00' }, today), /end time/i);
});

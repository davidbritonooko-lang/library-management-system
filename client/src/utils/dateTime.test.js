import assert from 'node:assert/strict';
import test from 'node:test';
import { formatDate, formatTime } from './dateTime.js';

test('formatDate applies caller-provided locale options', () => {
  assert.equal(
    formatDate('2025-04-09T00:00:00.000Z', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    }),
    'April 9, 2025',
  );
});

test('formatTime preserves the existing ISO UTC time display', () => {
  assert.equal(formatTime('2025-04-09T14:35:00.000Z'), '14:35');
});

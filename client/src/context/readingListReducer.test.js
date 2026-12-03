import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mergeReadingLists,
  readStoredList,
  readingListReducer,
} from './readingListReducer.js';

const first = { id: 'book-1', title: 'First' };
const second = { id: 'book-2', title: 'Second' };

test('ADD_BOOK appends a book and prevents duplicate IDs', () => {
  const withFirst = readingListReducer([], { type: 'ADD_BOOK', book: first });
  assert.deepEqual(withFirst, [first]);
  assert.equal(readingListReducer(withFirst, { type: 'ADD_BOOK', book: first }), withFirst);
});

test('REMOVE_BOOK removes only the requested book', () => {
  assert.deepEqual(readingListReducer([first, second], { type: 'REMOVE_BOOK', id: first.id }), [second]);
});

test('CLEAR_LIST empties the collection', () => {
  assert.deepEqual(readingListReducer([first, second], { type: 'CLEAR_LIST' }), []);
});

test('mergeReadingLists preserves order and deduplicates by book ID', () => {
  assert.deepEqual(mergeReadingLists([first], [{ ...first, title: 'Updated' }, second]), [first, second]);
});

test('readStoredList handles malformed storage and filters invalid records', () => {
  const storage = { getItem: () => '[{"id":"book-1"},{"title":"missing id"}]' };
  assert.deepEqual(readStoredList('key', storage), [{ id: 'book-1' }]);
  assert.deepEqual(readStoredList('key', { getItem: () => '{invalid' }), []);
});

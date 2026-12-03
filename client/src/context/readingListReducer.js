export const GUEST_READING_LIST_KEY = 'readingList:guest';
export const USER_READING_LIST_PREFIX = 'readingList:user:';

export function readingListReducer(state, action) {
  switch (action.type) {
    case 'ADD_BOOK':
      if (!action.book?.id || state.some((book) => book.id === action.book.id)) return state;
      return [...state, action.book];
    case 'REMOVE_BOOK':
      return state.filter((book) => book.id !== action.id);
    case 'CLEAR_LIST':
      return [];
    case 'REPLACE_LIST':
      return Array.isArray(action.books) ? action.books : [];
    default:
      return state;
  }
}

export function readStoredList(key, storage = globalThis.localStorage) {
  try {
    const parsed = JSON.parse(storage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed.filter((book) => book && typeof book.id === 'string') : [];
  } catch {
    return [];
  }
}

export function mergeReadingLists(...lists) {
  const books = new Map();
  for (const list of lists) {
    for (const book of list) {
      if (book?.id && !books.has(book.id)) books.set(book.id, book);
    }
  }
  return [...books.values()];
}

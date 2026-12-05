import { createContext, useContext, useEffect, useMemo, useReducer, useState } from 'react';
import {
  GUEST_READING_LIST_KEY,
  USER_READING_LIST_PREFIX,
  mergeReadingLists,
  readStoredList,
  readingListReducer,
} from './readingListReducer.js';

const ReadingListContext = createContext(null);

function getInitialKey() {
  try {
    const user = JSON.parse(localStorage.getItem('auth_user') || 'null');
    return user?.id ? USER_READING_LIST_PREFIX + user.id : GUEST_READING_LIST_KEY;
  } catch {
    return GUEST_READING_LIST_KEY;
  }
}

export function ReadingListProvider({ children }) {
  const [storageKey, setStorageKey] = useState(getInitialKey);
  const [books, dispatch] = useReducer(readingListReducer, storageKey, readStoredList);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(books));
    } catch {
      // Keep the in-memory list usable if browser storage is unavailable or full.
    }
  }, [books, storageKey]);

  useEffect(() => {
    function handleLogin(event) {
      const userId = event.detail?.userId;
      if (!userId) return;
      const nextKey = USER_READING_LIST_PREFIX + userId;
      const merged = mergeReadingLists(readStoredList(nextKey), readStoredList(GUEST_READING_LIST_KEY));
      try {
        localStorage.setItem(nextKey, JSON.stringify(merged));
        localStorage.removeItem(GUEST_READING_LIST_KEY);
      } catch {
        // The merged list remains available in memory for this session.
      }
      setStorageKey(nextKey);
      dispatch({ type: 'REPLACE_LIST', books: merged });
    }

    function handleLogout() {
      setStorageKey(GUEST_READING_LIST_KEY);
      dispatch({ type: 'REPLACE_LIST', books: readStoredList(GUEST_READING_LIST_KEY) });
    }

    window.addEventListener('reading-list:login', handleLogin);
    window.addEventListener('reading-list:logout', handleLogout);
    return () => {
      window.removeEventListener('reading-list:login', handleLogin);
      window.removeEventListener('reading-list:logout', handleLogout);
    };
  }, []);

  const value = useMemo(() => ({
    books,
    count: books.length,
    addBook: (book) => dispatch({ type: 'ADD_BOOK', book }),
    removeBook: (id) => dispatch({ type: 'REMOVE_BOOK', id }),
    clearList: () => dispatch({ type: 'CLEAR_LIST' }),
  }), [books]);

  return <ReadingListContext.Provider value={value}>{children}</ReadingListContext.Provider>;
}

export function useReadingList() {
  const context = useContext(ReadingListContext);
  if (!context) throw new Error('useReadingList must be used within ReadingListProvider');
  return context;
}

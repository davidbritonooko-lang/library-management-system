import { useEffect, useState } from 'react';
import { getApiError, getBook } from '../services/api.js';

export function useBookDetails(id) {
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    getBook(id, controller.signal)
      .then(setBook)
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(getApiError(requestError));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id]);

  return { book, loading, error };
}

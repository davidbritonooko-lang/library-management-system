import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000',
  timeout: 10000,
  headers: { Accept: 'application/json' },
});

api.interceptors.request.use((config) => {
  try {
    const token = localStorage.getItem('auth_token');
    if (token) config.headers.Authorization = 'Bearer ' + token;
  } catch {
    // Public catalog requests still work when browser storage is unavailable.
  }
  return config;
});

export async function getBooks({ search = '', genreId = '', page = 1, limit = 12, signal } = {}) {
  const response = await api.get('/books', {
    params: { search: search || undefined, genreId: genreId || undefined, page, limit },
    signal,
  });
  return response.data;
}

export async function getBook(id, signal) {
  const response = await api.get('/books/' + encodeURIComponent(id), { signal });
  return response.data;
}

export async function getGenres(signal) {
  const response = await api.get('/genres', { signal });
  return response.data;
}

export async function createBorrowRequest(bookId) {
  const response = await api.post('/borrow-requests', { bookId });
  return response.data;
}

export async function getMyBorrowRequests(signal) {
  const response = await api.get('/borrow-requests/me', { signal });
  return response.data;
}

export async function cancelBorrowRequest(id) {
  const response = await api.patch('/borrow-requests/' + encodeURIComponent(id) + '/cancel');
  return response.data;
}

export async function getSpaces(signal) {
  const response = await api.get('/spaces', { signal });
  return response.data;
}

export async function createSpaceBooking(payload) {
  const response = await api.post('/bookings', payload);
  return response.data;
}

export async function getMyBookings(signal) {
  const response = await api.get('/bookings/me', { signal });
  return response.data;
}

export async function cancelSpaceBooking(id) {
  const response = await api.patch('/bookings/' + encodeURIComponent(id) + '/cancel');
  return response.data;
}

export async function getAdminBorrowRequests(signal) {
  const response = await api.get('/admin/borrow-requests', { signal });
  return response.data;
}

export async function updateAdminBorrowRequest(id, status) {
  const response = await api.patch('/admin/borrow-requests/' + encodeURIComponent(id), { status });
  return response.data;
}

export async function getAdminBookings(signal) {
  const response = await api.get('/admin/bookings', { signal });
  return response.data;
}

export async function cancelAdminBooking(id) {
  const response = await api.patch('/admin/bookings/' + encodeURIComponent(id) + '/cancel');
  return response.data;
}

export async function createLibrarySpace(payload) {
  const response = await api.post('/spaces', payload);
  return response.data;
}

export async function createWaitlistEntry(bookId) {
  const response = await api.post('/waitlist', { bookId });
  return response.data;
}

export async function getMyWaitlist(signal) {
  const response = await api.get('/waitlist/me', { signal });
  return response.data;
}

export async function cancelWaitlistEntry(id) {
  const response = await api.delete('/waitlist/' + encodeURIComponent(id));
  return response.data;
}

export async function getAdminWaitlist(signal) {
  const response = await api.get('/admin/waitlist', { signal });
  return response.data;
}

export async function getMyLoans(signal) {
  const response = await api.get('/borrow/me', { signal });
  return response.data;
}

export function getApiError(error) {
  if (axios.isCancel(error) || error?.code === 'ERR_CANCELED') return '';
  if (error?.code === 'ECONNABORTED' || error?.code === 'ERR_NETWORK') {
    return 'We could not reach the library server. Check that the API is running and try again.';
  }
  return error?.response?.data?.message || 'Something went wrong. Please try again.';
}

export default api;

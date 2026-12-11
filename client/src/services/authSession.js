const AUTH_TOKEN_KEY = 'auth_token';
const AUTH_USER_KEY = 'auth_user';

export function readAuthSession(storage = globalThis.localStorage) {
  try {
    const token = storage.getItem(AUTH_TOKEN_KEY);
    let user = null;
    try {
      user = JSON.parse(storage.getItem(AUTH_USER_KEY) || 'null');
    } catch {
      user = null;
    }
    return {
      token,
      user,
      authenticated: Boolean(token),
      role: user?.role || '',
    };
  } catch {
    return { token: null, user: null, authenticated: false, role: '' };
  }
}

export function persistAuthSession(
  data,
  storage = globalThis.localStorage,
  dispatchLogin = (userId) => globalThis.window.dispatchEvent(
    new CustomEvent('reading-list:login', { detail: { userId } }),
  ),
  invalidResponseMessage = 'The server returned an invalid authentication response.',
) {
  if (!data?.access_token || !data?.user?.id) {
    throw new Error(invalidResponseMessage);
  }

  storage.setItem(AUTH_TOKEN_KEY, data.access_token);
  storage.setItem(AUTH_USER_KEY, JSON.stringify(data.user));
  dispatchLogin(data.user.id);
  return data.user;
}

export function clearAuthSession(
  storage = globalThis.localStorage,
  dispatchLogout = () => globalThis.window.dispatchEvent(new Event('reading-list:logout')),
) {
  try {
    storage.removeItem(AUTH_TOKEN_KEY);
    storage.removeItem(AUTH_USER_KEY);
  } catch {
    // Session navigation must still be cleared when browser storage is unavailable.
  }
  dispatchLogout();
}

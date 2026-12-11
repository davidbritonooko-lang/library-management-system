import assert from 'node:assert/strict';
import test from 'node:test';
import { clearAuthSession, persistAuthSession, readAuthSession } from './authSession.js';

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
}

test('readAuthSession returns token, user, and role from storage', () => {
  const storage = createStorage({
    auth_token: 'token-123',
    auth_user: JSON.stringify({ id: 'user-1', role: 'LIBRARIAN' }),
  });

  assert.deepEqual(readAuthSession(storage), {
    token: 'token-123',
    user: { id: 'user-1', role: 'LIBRARIAN' },
    authenticated: true,
    role: 'LIBRARIAN',
  });
});

test('readAuthSession safely handles unavailable and malformed storage', () => {
  assert.deepEqual(readAuthSession({
    getItem() { throw new Error('storage unavailable'); },
  }), { token: null, user: null, authenticated: false, role: '' });

  assert.deepEqual(readAuthSession(createStorage({
    auth_token: 'token-123',
    auth_user: '{invalid',
  })), {
    token: 'token-123',
    user: null,
    authenticated: true,
    role: '',
  });
});

test('persistAuthSession stores credentials and emits the login user id', () => {
  const storage = createStorage();
  const loginEvents = [];
  const user = { id: 'user-2', role: 'PATRON' };

  assert.equal(persistAuthSession(
    { access_token: 'token-456', user },
    storage,
    (userId) => loginEvents.push(userId),
  ), user);

  assert.equal(storage.getItem('auth_token'), 'token-456');
  assert.equal(storage.getItem('auth_user'), JSON.stringify(user));
  assert.deepEqual(loginEvents, ['user-2']);
});

test('persistAuthSession rejects incomplete authentication responses', () => {
  assert.throws(
    () => persistAuthSession({ access_token: 'token-only' }, createStorage(), () => {}),
    /invalid authentication response/i,
  );
});

test('clearAuthSession removes credentials and emits logout', () => {
  const storage = createStorage({ auth_token: 'token', auth_user: '{"id":"user-1"}' });
  const logoutEvents = [];

  clearAuthSession(storage, () => logoutEvents.push('logout'));

  assert.equal(storage.getItem('auth_token'), null);
  assert.equal(storage.getItem('auth_user'), null);
  assert.deepEqual(logoutEvents, ['logout']);
});

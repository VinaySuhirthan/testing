import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClearSessionCookie,
  buildSessionCookie,
  createSessionToken,
  parseCookies,
  verifyPassword,
  verifySessionToken,
} from '../api/_lib/auth.js';

const SECRET = 'test-session-secret-32-bytes-minimum';

test('verifyPassword compares passwords in constant time', () => {
  assert.equal(verifyPassword('correct-horse', 'correct-horse', SECRET), true);
  assert.equal(verifyPassword('wrong-horse', 'correct-horse', SECRET), false);
  assert.equal(verifyPassword('short', 'correct-horse-longer', SECRET), false);
  assert.equal(verifyPassword('', 'correct-horse', SECRET), false);
  assert.equal(verifyPassword(null, 'correct-horse', SECRET), false);
});

test('createSessionToken and verifySessionToken enforce signature and expiration', () => {
  const nowMs = 1_700_000_000_000;
  const token = createSessionToken({ secret: SECRET, ttlSeconds: 600, nowMs });

  const validResult = verifySessionToken(token, { secret: SECRET, nowMs: nowMs + 1000 });
  assert.equal(validResult.valid, true);
  assert.equal(typeof validResult.payload.exp, 'number');

  const wrongSecret = verifySessionToken(token, { secret: 'other-secret', nowMs });
  assert.equal(wrongSecret.valid, false);

  const tampered = `${token}x`;
  assert.equal(verifySessionToken(tampered, { secret: SECRET, nowMs }).valid, false);

  const expired = verifySessionToken(token, { secret: SECRET, nowMs: nowMs + 601_000 });
  assert.equal(expired.valid, false);
});

test('cookie parsing and secure cookie attributes', () => {
  const cookie = buildSessionCookie('abc.def', { ttlSeconds: 3600, secure: true });
  assert.match(cookie, /testing_session=abc\.def/);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /Max-Age=3600/);

  const cleared = buildClearSessionCookie({ secure: true });
  assert.match(cleared, /Max-Age=0/);
  assert.match(cleared, /HttpOnly/);

  const parsed = parseCookies('foo=bar; testing_session=abc%2Edef; malformed=%E0%A4%A');
  assert.equal(parsed.foo, 'bar');
  assert.equal(parsed.testing_session, 'abc.def');
  assert.equal(parsed.malformed, '%E0%A4%A');
});

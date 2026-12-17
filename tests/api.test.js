import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createLoginHandler } from '../api/auth/login.js';
import { createLogoutHandler } from '../api/auth/logout.js';
import { createSessionHandler } from '../api/auth/session.js';
import { createMessagesHandler } from '../api/messages/index.js';
import { ConfigError, getConfig, parseDotEnv } from '../api/_lib/config.js';
import { LoginRateLimiter } from '../api/_lib/rateLimit.js';
import { MemoryMessageStore } from '../api/_lib/storage/memory.js';

function createTestConfig() {
  return {
    accessPassword: 'super-secret-password',
    sessionSecret: 'test-session-secret-key-at-least-32-chars',
    messageTtlSeconds: 900,
    maxTtlSeconds: 3600,
    maxMessageLength: 50,
    sessionTtlSeconds: 3600,
    isProduction: false,
  };
}

function createMockReq({ method = 'GET', headers = {}, body } = {}) {
  const payload = body === undefined ? null : JSON.stringify(body);
  const stream = Readable.from(payload ? [Buffer.from(payload, 'utf8')] : []);
  stream.method = method;
  stream.headers = {
    host: 'localhost:5173',
    ...(payload ? { 'content-type': 'application/json' } : {}),
    ...headers,
  };
  stream.socket = { remoteAddress: '127.0.0.1', encrypted: false };
  return stream;
}

function createMockRes() {
  const headers = {};
  let body = '';
  return {
    statusCode: 200,
    headersSent: false,
    setHeader(name, value) {
      headers[name.toLowerCase()] = value;
    },
    getHeader(name) {
      return headers[name.toLowerCase()];
    },
    end(chunk = '') {
      body += chunk;
      this.headersSent = true;
    },
    json() {
      return JSON.parse(body);
    },
  };
}

function extractCookiePair(setCookieHeader) {
  return String(setCookieHeader).split(';')[0];
}

test('unauthenticated message requests are rejected with 401', async () => {
  const store = new MemoryMessageStore();
  await store.saveMessage({ text: 'secret text', ttlSeconds: 300 });

  const messagesHandler = createMessagesHandler({
    loadConfig: createTestConfig,
    getStore: () => store,
  });

  for (const method of ['GET', 'POST', 'DELETE']) {
    const req = createMockReq({
      method,
      body: method === 'POST' ? { text: 'attempt' } : undefined,
    });
    const res = createMockRes();
    await messagesHandler(req, res);

    assert.equal(res.statusCode, 401);
    assert.equal(res.json().error, 'Authentication required.');
    assert.equal(JSON.stringify(res.json()).includes('secret text'), false);
  }
});

test('login, session, submit, retrieve, delete, and logout flow', async () => {
  const store = new MemoryMessageStore();
  const rateLimiter = new LoginRateLimiter({ maxAttempts: 3, windowMs: 60_000 });
  const loadConfig = createTestConfig;

  const loginHandler = createLoginHandler({ loadConfig, rateLimiter });
  const sessionHandler = createSessionHandler({ loadConfig });
  const logoutHandler = createLogoutHandler();
  const messagesHandler = createMessagesHandler({
    loadConfig,
    getStore: () => store,
  });

  // Wrong password -> 401
  const badRes = createMockRes();
  await loginHandler(
    createMockReq({ method: 'POST', body: { password: 'wrong' } }),
    badRes
  );
  assert.equal(badRes.statusCode, 401);

  // Valid login -> 200 + HttpOnly cookie, no secrets in JSON
  const okRes = createMockRes();
  await loginHandler(
    createMockReq({ method: 'POST', body: { password: 'super-secret-password' } }),
    okRes
  );
  assert.equal(okRes.statusCode, 200);
  const loginJson = okRes.json();
  assert.equal(loginJson.authenticated, true);
  assert.equal(JSON.stringify(loginJson).includes('super-secret-password'), false);
  const cookie = extractCookiePair(okRes.getHeader('set-cookie'));

  // Session check -> authenticated: true
  const sessRes = createMockRes();
  await sessionHandler(
    createMockReq({ method: 'GET', headers: { cookie } }),
    sessRes
  );
  assert.equal(sessRes.statusCode, 200);
  assert.equal(sessRes.json().authenticated, true);

  // Validation: empty text -> 400
  const emptyRes = createMockRes();
  await messagesHandler(
    createMockReq({ method: 'POST', headers: { cookie }, body: { text: '   ' } }),
    emptyRes
  );
  assert.equal(emptyRes.statusCode, 400);

  // Validation: oversized text -> 413
  const bigRes = createMockRes();
  await messagesHandler(
    createMockReq({ method: 'POST', headers: { cookie }, body: { text: 'a'.repeat(51) } }),
    bigRes
  );
  assert.equal(bigRes.statusCode, 413);

  // Validation: cross-origin blocked -> 403
  const csrfRes = createMockRes();
  await messagesHandler(
    createMockReq({
      method: 'POST',
      headers: { cookie, origin: 'https://evil.example' },
      body: { text: 'hello' },
    }),
    csrfRes
  );
  assert.equal(csrfRes.statusCode, 403);

  // Submit valid text -> 201
  const submitRes = createMockRes();
  await messagesHandler(
    createMockReq({
      method: 'POST',
      headers: { cookie },
      body: { text: 'Hello across devices', ttlSeconds: 300 },
    }),
    submitRes
  );
  assert.equal(submitRes.statusCode, 201);
  assert.ok(submitRes.json().message.submittedAt);

  // Retrieve text -> 200 with text and timestamps
  const getRes = createMockRes();
  await messagesHandler(
    createMockReq({ method: 'GET', headers: { cookie } }),
    getRes
  );
  assert.equal(getRes.statusCode, 200);
  const retrieved = getRes.json().message;
  assert.equal(retrieved.text, 'Hello across devices');
  assert.ok(retrieved.submittedAt);
  assert.ok(retrieved.retrievedAt);
  assert.equal(retrieved.retrievalCount, 1);

  // Delete text -> 200
  const delRes = createMockRes();
  await messagesHandler(
    createMockReq({ method: 'DELETE', headers: { cookie } }),
    delRes
  );
  assert.equal(delRes.statusCode, 200);
  assert.equal(delRes.json().cleared, true);

  // Logout clears cookie
  const logoutRes = createMockRes();
  await logoutHandler(createMockReq({ method: 'POST', headers: { cookie } }), logoutRes);
  assert.equal(logoutRes.statusCode, 200);
  assert.match(logoutRes.getHeader('set-cookie'), /Max-Age=0/);
});

test('login rate limiter blocks excessive failed attempts without leaking secrets', async () => {
  const rateLimiter = new LoginRateLimiter({ maxAttempts: 2, windowMs: 60_000 });
  const loginHandler = createLoginHandler({
    loadConfig: createTestConfig,
    rateLimiter,
  });

  for (let i = 0; i < 2; i += 1) {
    const res = createMockRes();
    await loginHandler(createMockReq({ method: 'POST', body: { password: 'bad' } }), res);
    assert.equal(res.statusCode, 401);
  }

  const blockedRes = createMockRes();
  await loginHandler(createMockReq({ method: 'POST', body: { password: 'bad' } }), blockedRes);
  assert.equal(blockedRes.statusCode, 429);
  assert.ok(blockedRes.getHeader('retry-after'));
});

test('missing server config fails closed without exposing sensitive values', async () => {
  const loginHandler = createLoginHandler({
    loadConfig: () => {
      throw new ConfigError('Missing required server configuration: APP_ACCESS_PASSWORD');
    },
    rateLimiter: new LoginRateLimiter(),
  });

  const res = createMockRes();
  await loginHandler(createMockReq({ method: 'POST', body: { password: 'anything' } }), res);
  assert.equal(res.statusCode, 500);
  assert.equal(res.json().error, 'Server configuration error.');
});

test('parseDotEnv and getConfig fall back to .env when process.env lacks keys', () => {
  const parsed = parseDotEnv('# comment\nAPP_ACCESS_PASSWORD="123"\nSESSION_SECRET=\'abc\'\n');
  assert.equal(parsed.APP_ACCESS_PASSWORD, '123');
  assert.equal(parsed.SESSION_SECRET, 'abc');

  const cfg = getConfig();
  assert.equal(cfg.accessPassword, '123');
  assert.equal(cfg.sessionSecret, '123');
});

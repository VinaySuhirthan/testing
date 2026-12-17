import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE_NAME = 'testing_session';

function toBase64Url(input) {
  return Buffer.from(input).toString('base64url');
}

function fromBase64Url(input) {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function signPayload(payloadB64, secret) {
  return createHmac('sha256', secret).update(payloadB64).digest('base64url');
}

/**
 * Constant-time password comparison via keyed HMAC-SHA256 digests so
 * neither timing nor password length leaks.
 */
export function verifyPassword(candidatePassword, expectedPassword, secret) {
  if (typeof candidatePassword !== 'string' || typeof expectedPassword !== 'string' || !secret) {
    return false;
  }
  const candidateDigest = createHmac('sha256', secret).update(candidatePassword, 'utf8').digest();
  const expectedDigest = createHmac('sha256', secret).update(expectedPassword, 'utf8').digest();
  return timingSafeEqual(candidateDigest, expectedDigest);
}

/**
 * Creates a signed, expiring session token.
 */
export function createSessionToken({ secret, ttlSeconds, nowMs = Date.now() }) {
  const iat = Math.floor(nowMs / 1000);
  const exp = iat + ttlSeconds;
  const jti = randomBytes(16).toString('hex');
  const payloadB64 = toBase64Url(JSON.stringify({ iat, exp, jti }));
  const sigB64 = signPayload(payloadB64, secret);
  return `${payloadB64}.${sigB64}`;
}

/**
 * Verifies a signed session token and enforces expiration.
 */
export function verifySessionToken(token, { secret, nowMs = Date.now() }) {
  if (typeof token !== 'string' || !secret) {
    return { valid: false };
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return { valid: false };
  }

  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) {
    return { valid: false };
  }

  const expectedSig = signPayload(payloadB64, secret);
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) {
    return { valid: false };
  }

  try {
    const payload = JSON.parse(fromBase64Url(payloadB64));
    const nowSec = Math.floor(nowMs / 1000);
    if (
      !payload ||
      typeof payload.exp !== 'number' ||
      typeof payload.iat !== 'number' ||
      payload.exp <= nowSec
    ) {
      return { valid: false };
    }
    return { valid: true, payload };
  } catch {
    return { valid: false };
  }
}

/**
 * Parses the Cookie header safely into a key-value map.
 */
export function parseCookies(cookieHeader) {
  const cookies = {};
  if (typeof cookieHeader !== 'string' || !cookieHeader) {
    return cookies;
  }

  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const rawVal = part.slice(eqIndex + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }

  return cookies;
}

export function buildSessionCookie(token, { ttlSeconds, secure }) {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${ttlSeconds}`,
  ];
  if (secure) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function buildClearSessionCookie({ secure }) {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    'Max-Age=0',
  ];
  if (secure) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function authenticateRequest(req, config, nowMs = Date.now()) {
  const cookies = parseCookies(req.headers?.cookie);
  const token = cookies[SESSION_COOKIE_NAME];
  return verifySessionToken(token, { secret: config.sessionSecret, nowMs });
}

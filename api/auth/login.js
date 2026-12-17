import {
  buildSessionCookie,
  createSessionToken,
  verifyPassword,
} from '../_lib/auth.js';
import { getConfig } from '../_lib/config.js';
import {
  assertSameOrigin,
  HttpError,
  handleRouteError,
  isSecureRequest,
  readJsonBody,
  sendJson,
} from '../_lib/http.js';
import { getClientIp, getLoginRateLimiter } from '../_lib/rateLimit.js';

export function createLoginHandler({
  loadConfig = getConfig,
  rateLimiter = getLoginRateLimiter(),
} = {}) {
  return async function loginHandler(req, res) {
    try {
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        throw new HttpError(405, 'Method not allowed.');
      }

      assertSameOrigin(req);

      const config = loadConfig();
      const clientIp = getClientIp(req);
      const rateCheck = rateLimiter.check(clientIp);
      if (!rateCheck.allowed) {
        res.setHeader('Retry-After', String(rateCheck.retryAfterSeconds));
        throw new HttpError(429, 'Too many failed attempts. Please try again later.');
      }

      const body = await readJsonBody(req, { maxBytes: 4096 });
      const password = body.password;
      if (typeof password !== 'string' || password.length === 0 || password.length > 1024) {
        throw new HttpError(400, 'A valid password is required.');
      }

      const matches = verifyPassword(password, config.accessPassword, config.sessionSecret);
      if (!matches) {
        rateLimiter.recordFailure(clientIp);
        throw new HttpError(401, 'Invalid password.');
      }

      rateLimiter.reset(clientIp);

      const token = createSessionToken({
        secret: config.sessionSecret,
        ttlSeconds: config.sessionTtlSeconds,
      });
      const secure = isSecureRequest(req, config.isProduction);
      res.setHeader(
        'Set-Cookie',
        buildSessionCookie(token, {
          ttlSeconds: config.sessionTtlSeconds,
          secure,
        })
      );

      sendJson(res, 200, {
        authenticated: true,
        maxMessageLength: config.maxMessageLength,
        defaultTtlSeconds: config.messageTtlSeconds,
        maxTtlSeconds: config.maxTtlSeconds,
        sessionTtlSeconds: config.sessionTtlSeconds,
      });
    } catch (err) {
      handleRouteError(res, err);
    }
  };
}

export default createLoginHandler();

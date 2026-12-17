import { authenticateRequest } from '../_lib/auth.js';
import { getConfig } from '../_lib/config.js';
import { HttpError, handleRouteError, sendJson } from '../_lib/http.js';

export function createSessionHandler({ loadConfig = getConfig } = {}) {
  return async function sessionHandler(req, res) {
    try {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        throw new HttpError(405, 'Method not allowed.');
      }

      const config = loadConfig();
      const auth = authenticateRequest(req, config);
      if (!auth.valid) {
        sendJson(res, 200, { authenticated: false });
        return;
      }

      sendJson(res, 200, {
        authenticated: true,
        expiresAt: new Date(auth.payload.exp * 1000).toISOString(),
        maxMessageLength: config.maxMessageLength,
        defaultTtlSeconds: config.messageTtlSeconds,
        maxTtlSeconds: config.maxTtlSeconds,
      });
    } catch (err) {
      handleRouteError(res, err);
    }
  };
}

export default createSessionHandler();

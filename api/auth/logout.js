import { buildClearSessionCookie } from '../_lib/auth.js';
import {
  assertSameOrigin,
  HttpError,
  handleRouteError,
  isSecureRequest,
  sendJson,
} from '../_lib/http.js';

export function createLogoutHandler() {
  return async function logoutHandler(req, res) {
    try {
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        throw new HttpError(405, 'Method not allowed.');
      }

      assertSameOrigin(req);

      const isProduction = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
      const secure = isSecureRequest(req, isProduction);
      res.setHeader('Set-Cookie', buildClearSessionCookie({ secure }));

      sendJson(res, 200, { authenticated: false });
    } catch (err) {
      handleRouteError(res, err);
    }
  };
}

export default createLogoutHandler();

export class HttpError extends Error {
  constructor(statusCode, publicMessage) {
    super(publicMessage);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.publicMessage = publicMessage;
  }
}

export function applySecurityHeaders(res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
}

export function isSecureRequest(req, isProduction = false) {
  if (isProduction) return true;
  const proto = req.headers?.['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim().toLowerCase() === 'https') {
    return true;
  }
  return Boolean(req.socket?.encrypted);
}

/**
 * Verifies same-origin for browser state-changing requests when Origin is supplied.
 */
export function assertSameOrigin(req) {
  const origin = req.headers?.origin;
  if (!origin) {
    return;
  }
  const host = req.headers?.['x-forwarded-host'] || req.headers?.host;
  if (!host) {
    throw new HttpError(403, 'Forbidden');
  }
  let parsedOrigin;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    throw new HttpError(403, 'Forbidden');
  }
  if (parsedOrigin.host !== host) {
    throw new HttpError(403, 'Forbidden');
  }
}

export function sendJson(res, statusCode, data) {
  applySecurityHeaders(res);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

export function sendError(res, statusCode, message) {
  sendJson(res, statusCode, { error: message });
}

export function handleRouteError(res, err) {
  if (err instanceof HttpError) {
    sendError(res, err.statusCode, err.publicMessage);
    return;
  }
  if (err?.name === 'ConfigError') {
    console.error('[config]', err.message);
    sendError(res, 500, 'Server configuration error.');
    return;
  }
  console.error('[api] Unexpected internal error');
  sendError(res, 500, 'Internal server error.');
}

/**
 * Parses JSON request body safely with strict size and content-type checks.
 * Supports both Vercel pre-parsed req.body and raw Node stream requests.
 */
export async function readJsonBody(req, { maxBytes = 65536 } = {}) {
  const contentType = req.headers?.['content-type'] || '';
  if (!String(contentType).toLowerCase().includes('application/json')) {
    throw new HttpError(415, 'Content-Type must be application/json.');
  }

  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf8') > maxBytes) {
        throw new HttpError(413, 'Request payload is too large.');
      }
      try {
        const parsed = JSON.parse(req.body);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new HttpError(400, 'Invalid JSON payload.');
        }
        return parsed;
      } catch (err) {
        if (err instanceof HttpError) throw err;
        throw new HttpError(400, 'Invalid JSON payload.');
      }
    }

    if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
      const approxBytes = Buffer.byteLength(JSON.stringify(req.body), 'utf8');
      if (approxBytes > maxBytes) {
        throw new HttpError(413, 'Request payload is too large.');
      }
      return req.body;
    }

    throw new HttpError(400, 'Invalid JSON payload.');
  }

  const chunks = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk;
    totalBytes += buf.length;
    if (totalBytes > maxBytes) {
      throw new HttpError(413, 'Request payload is too large.');
    }
    chunks.push(buf);
  }

  const rawBody = Buffer.concat(chunks).toString('utf8');
  if (!rawBody.trim()) {
    throw new HttpError(400, 'Request body is required.');
  }

  try {
    const parsed = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new HttpError(400, 'Invalid JSON payload.');
    }
    return parsed;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, 'Invalid JSON payload.');
  }
}

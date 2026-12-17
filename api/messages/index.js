import { authenticateRequest } from '../_lib/auth.js';
import { getConfig } from '../_lib/config.js';
import {
  assertSameOrigin,
  HttpError,
  handleRouteError,
  readJsonBody,
  sendJson,
} from '../_lib/http.js';
import { getMessageStore } from '../_lib/storage/index.js';

function validateTtl(rawTtl, config) {
  if (rawTtl === undefined || rawTtl === null) {
    return config.messageTtlSeconds;
  }
  if (typeof rawTtl !== 'number' || !Number.isInteger(rawTtl)) {
    throw new HttpError(400, 'Expiration time must be an integer number of seconds.');
  }
  const minTtl = Math.min(60, config.messageTtlSeconds);
  if (rawTtl < minTtl || rawTtl > config.maxTtlSeconds) {
    throw new HttpError(
      400,
      `Expiration time must be between ${minTtl} and ${config.maxTtlSeconds} seconds.`
    );
  }
  return rawTtl;
}

function validateText(rawText, config) {
  if (typeof rawText !== 'string') {
    throw new HttpError(400, 'Message text must be a string.');
  }
  if (rawText.trim().length === 0) {
    throw new HttpError(400, 'Message text cannot be empty.');
  }
  if (rawText.length > config.maxMessageLength) {
    throw new HttpError(
      413,
      `Message exceeds maximum length of ${config.maxMessageLength} characters.`
    );
  }
  return rawText;
}

export function createMessagesHandler({
  loadConfig = getConfig,
  getStore = getMessageStore,
} = {}) {
  return async function messagesHandler(req, res) {
    try {
      const config = loadConfig();
      const auth = authenticateRequest(req, config);
      if (!auth.valid) {
        throw new HttpError(401, 'Authentication required.');
      }

      const store = getStore();

      if (req.method === 'GET') {
        const message = await store.getLatestMessage();
        sendJson(res, 200, { message });
        return;
      }

      if (req.method === 'POST') {
        assertSameOrigin(req);
        const maxBytes = Math.max(65536, config.maxMessageLength * 4 + 2048);
        const body = await readJsonBody(req, { maxBytes });
        const text = validateText(body.text, config);
        const ttlSeconds = validateTtl(body.ttlSeconds, config);

        const saved = await store.saveMessage({ text, ttlSeconds });
        sendJson(res, 201, { message: saved });
        return;
      }

      if (req.method === 'DELETE') {
        assertSameOrigin(req);
        const result = await store.clearMessage();
        sendJson(res, 200, result);
        return;
      }

      res.setHeader('Allow', 'GET, POST, DELETE');
      throw new HttpError(405, 'Method not allowed.');
    } catch (err) {
      handleRouteError(res, err);
    }
  };
}

export default createMessagesHandler();

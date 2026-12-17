import { randomUUID } from 'node:crypto';
import { MessageStore } from './interface.js';

/**
 * In-memory temporary server-side storage adapter with automatic TTL expiration.
 * Suitable for local development and warm serverless instances; swap with a
 * persistent adapter (e.g. Redis / Vercel KV / Postgres) via storage/index.js
 * for durable cross-instance storage.
 */
export class MemoryMessageStore extends MessageStore {
  constructor() {
    super();
    this._current = null;
  }

  _purgeIfExpired(nowMs) {
    if (this._current && nowMs >= this._current.expiresAtMs) {
      this._current = null;
    }
  }

  async saveMessage({ text, ttlSeconds, nowMs = Date.now() }) {
    this._purgeIfExpired(nowMs);

    const submittedAtMs = nowMs;
    const expiresAtMs = nowMs + ttlSeconds * 1000;
    const id = randomUUID();

    this._current = {
      id,
      text,
      submittedAtMs,
      retrievedAtMs: null,
      expiresAtMs,
      retrievalCount: 0,
    };

    return {
      id,
      submittedAt: new Date(submittedAtMs).toISOString(),
      expiresAt: new Date(expiresAtMs).toISOString(),
      ttlSeconds,
    };
  }

  async getLatestMessage({ nowMs = Date.now() } = {}) {
    this._purgeIfExpired(nowMs);

    if (!this._current) {
      return null;
    }

    const previousRetrievedAt = this._current.retrievedAtMs !== null
      ? new Date(this._current.retrievedAtMs).toISOString()
      : null;

    this._current.retrievedAtMs = nowMs;
    this._current.retrievalCount += 1;

    return {
      id: this._current.id,
      text: this._current.text,
      submittedAt: new Date(this._current.submittedAtMs).toISOString(),
      retrievedAt: new Date(nowMs).toISOString(),
      previousRetrievedAt,
      expiresAt: new Date(this._current.expiresAtMs).toISOString(),
      retrievalCount: this._current.retrievalCount,
    };
  }

  async clearMessage() {
    const hadMessage = this._current !== null;
    this._current = null;
    return { cleared: hadMessage };
  }
}

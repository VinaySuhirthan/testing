/**
 * Storage contract for temporary or persistent text-sharing backends.
 * Implement this interface to swap in Redis, Vercel KV, SQLite, or Postgres
 * without modifying any API route handlers.
 */
export class MessageStore {
  /**
   * Stores a new message, replacing any previous temporary message.
   * @param {{ text: string, ttlSeconds: number, nowMs?: number }} params
   * @returns {Promise<{ id: string, submittedAt: string, expiresAt: string, ttlSeconds: number }>}
   */
  async saveMessage(_params) {
    throw new Error('MessageStore.saveMessage must be implemented by subclass');
  }

  /**
   * Retrieves the latest active (non-expired) message and records the retrieval timestamp.
   * Returns null when no message exists or the stored message has expired.
   * @param {{ nowMs?: number }} [params]
   * @returns {Promise<{
   *   id: string,
   *   text: string,
   *   submittedAt: string,
   *   retrievedAt: string,
   *   previousRetrievedAt: string | null,
   *   expiresAt: string,
   *   retrievalCount: number
   * } | null>}
   */
  async getLatestMessage(_params) {
    throw new Error('MessageStore.getLatestMessage must be implemented by subclass');
  }

  /**
   * Clears any currently stored message.
   * @returns {Promise<{ cleared: boolean }>}
   */
  async clearMessage() {
    throw new Error('MessageStore.clearMessage must be implemented by subclass');
  }
}

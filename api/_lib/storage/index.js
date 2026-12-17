import { MemoryMessageStore } from './memory.js';

const GLOBAL_STORE_KEY = Symbol.for('testing.messageStore.v1');

/**
 * Returns the active MessageStore singleton.
 * To upgrade to a persistent database later (e.g. Redis, Vercel KV, Postgres),
 * instantiate and return your new MessageStore subclass here.
 */
export function getMessageStore() {
  if (!globalThis[GLOBAL_STORE_KEY]) {
    globalThis[GLOBAL_STORE_KEY] = new MemoryMessageStore();
  }
  return globalThis[GLOBAL_STORE_KEY];
}

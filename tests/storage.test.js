import test from 'node:test';
import assert from 'node:assert/strict';
import { MemoryMessageStore } from '../api/_lib/storage/memory.js';

test('MemoryMessageStore saves, retrieves with timestamps, expires, and clears', async () => {
  const store = new MemoryMessageStore();
  const baseMs = 1_700_000_000_000;

  assert.equal(await store.getLatestMessage({ nowMs: baseMs }), null);

  const saved = await store.saveMessage({
    text: 'hello from device A',
    ttlSeconds: 120,
    nowMs: baseMs,
  });

  assert.equal(saved.submittedAt, new Date(baseMs).toISOString());
  assert.equal(saved.expiresAt, new Date(baseMs + 120_000).toISOString());

  const firstRead = await store.getLatestMessage({ nowMs: baseMs + 5_000 });
  assert.ok(firstRead);
  assert.equal(firstRead.text, 'hello from device A');
  assert.equal(firstRead.submittedAt, saved.submittedAt);
  assert.equal(firstRead.retrievedAt, new Date(baseMs + 5_000).toISOString());
  assert.equal(firstRead.previousRetrievedAt, null);
  assert.equal(firstRead.retrievalCount, 1);

  const secondRead = await store.getLatestMessage({ nowMs: baseMs + 10_000 });
  assert.equal(secondRead.retrievalCount, 2);
  assert.equal(secondRead.previousRetrievedAt, firstRead.retrievedAt);

  // Expired at exactly expiresAtMs
  const afterExpiry = await store.getLatestMessage({ nowMs: baseMs + 120_000 });
  assert.equal(afterExpiry, null);

  await store.saveMessage({ text: 'temporary', ttlSeconds: 60, nowMs: baseMs });
  const cleared = await store.clearMessage();
  assert.equal(cleared.cleared, true);
  assert.equal(await store.getLatestMessage({ nowMs: baseMs + 1_000 }), null);
});

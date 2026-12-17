import { useEffect, useState } from 'react';
import {
  ApiError,
  clearStoredMessage,
  retrieveLatestMessage,
} from '../lib/api.js';
import { formatRemainingTime, formatTimestamp } from '../lib/format.js';

async function copyTextToClipboard(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    await navigator.clipboard.writeText(text);
    return;
  }

  const helper = document.createElement('textarea');
  helper.value = text;
  helper.setAttribute('readonly', '');
  helper.style.position = 'fixed';
  helper.style.opacity = '0';
  document.body.appendChild(helper);
  helper.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(helper);
  if (!ok) {
    throw new Error('Clipboard copy is unavailable in this browser.');
  }
}

export function RetrievePanel({ onUnauthorized }) {
  const [message, setMessage] = useState(null);
  const [hasChecked, setHasChecked] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!message?.expiresAt) return undefined;
    const intervalId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [message?.expiresAt]);

  useEffect(() => {
    if (!copied) return undefined;
    const timerId = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timerId);
  }, [copied]);

  async function handleRetrieve() {
    setError('');
    setCopied(false);
    setIsLoading(true);
    try {
      const data = await retrieveLatestMessage();
      setMessage(data.message);
      setHasChecked(true);
      setNowMs(Date.now());
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setError(err instanceof Error ? err.message : 'Failed to retrieve text.');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleClear() {
    setError('');
    setIsClearing(true);
    try {
      await clearStoredMessage();
      setMessage(null);
      setHasChecked(true);
      setCopied(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setError(err instanceof Error ? err.message : 'Failed to clear stored text.');
    } finally {
      setIsClearing(false);
    }
  }

  async function handleCopy() {
    if (!message?.text) return;
    setError('');
    try {
      await copyTextToClipboard(message.text);
      setCopied(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not copy to clipboard.');
    }
  }

  const isExpiredLocally = message?.expiresAt
    ? new Date(message.expiresAt).getTime() <= nowMs
    : false;

  return (
    <section className="card" aria-labelledby="retrieve-heading">
      <div className="card-header">
        <div>
          <h2 id="retrieve-heading" className="card-title">Retrieve Text</h2>
          <p className="card-description">
            Fetch the latest active text submitted from another device.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={handleRetrieve}
          disabled={isLoading || isClearing}
        >
          {isLoading ? 'Retrieving…' : 'Retrieve Latest'}
        </button>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {isLoading && (
        <div className="skeleton-block" role="status" aria-busy="true" aria-label="Retrieving text" />
      )}

      {!isLoading && !message && (
        <div className="empty-state" role="status">
          <h3 className="empty-state-title">
            {hasChecked ? 'No active text available' : 'Ready to retrieve'}
          </h3>
          <p className="empty-state-body">
            {hasChecked
              ? 'Nothing is currently stored, or the previous message has expired.'
              : 'Click "Retrieve Latest" to fetch text submitted from another device.'}
          </p>
        </div>
      )}

      {!isLoading && message && (
        <div>
          <div className="retrieved-box" aria-label="Retrieved text content">
            <pre className="retrieved-text">{message.text}</pre>
          </div>

          <div className="controls-row" style={{ marginBottom: '1rem' }}>
            <div className="button-group">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleCopy}
                disabled={isExpiredLocally}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
                <span>{copied ? 'Copied!' : 'Copy to Clipboard'}</span>
              </button>

              <button
                type="button"
                className="btn btn-danger-ghost btn-sm"
                onClick={handleClear}
                disabled={isClearing}
              >
                {isClearing ? 'Clearing…' : 'Delete from Server'}
              </button>
            </div>

            <span className="char-count" aria-live="polite">
              {copied ? 'Copied to clipboard' : formatRemainingTime(message.expiresAt, nowMs)}
            </span>
          </div>

          <dl className="meta-grid">
            <div className="meta-item">
              <dt className="meta-label">Submitted</dt>
              <dd className="meta-value" style={{ margin: 0 }}>
                {formatTimestamp(message.submittedAt)}
              </dd>
            </div>
            <div className="meta-item">
              <dt className="meta-label">Retrieved</dt>
              <dd className="meta-value" style={{ margin: 0 }}>
                {formatTimestamp(message.retrievedAt)}
              </dd>
            </div>
            <div className="meta-item">
              <dt className="meta-label">Expires</dt>
              <dd className="meta-value" style={{ margin: 0 }}>
                {formatTimestamp(message.expiresAt)}
              </dd>
            </div>
            <div className="meta-item">
              <dt className="meta-label">Retrieval Count</dt>
              <dd className="meta-value" style={{ margin: 0 }}>
                {message.retrievalCount}
              </dd>
            </div>
          </dl>
        </div>
      )}
    </section>
  );
}

import { useMemo, useState } from 'react';
import { ApiError, submitMessage } from '../lib/api.js';
import { buildTtlOptions, formatTimestamp } from '../lib/format.js';

export function SubmitPanel({
  maxMessageLength,
  defaultTtlSeconds,
  maxTtlSeconds,
  onUnauthorized,
}) {
  const ttlOptions = useMemo(
    () => buildTtlOptions(defaultTtlSeconds, maxTtlSeconds),
    [defaultTtlSeconds, maxTtlSeconds]
  );

  const [text, setText] = useState('');
  const [ttlSeconds, setTtlSeconds] = useState(defaultTtlSeconds);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [lastSubmitted, setLastSubmitted] = useState(null);

  const trimmedLength = text.trim().length;
  const charCount = text.length;
  const isTooLong = charCount > maxMessageLength;
  const isNearLimit = !isTooLong && charCount >= Math.floor(maxMessageLength * 0.85);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (trimmedLength === 0) {
      setError('Enter some non-empty text before submitting.');
      return;
    }
    if (isTooLong) {
      setError(`Text exceeds the ${maxMessageLength.toLocaleString()} character limit.`);
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await submitMessage({ text, ttlSeconds });
      setLastSubmitted(data.message);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setError(err instanceof Error ? err.message : 'Failed to submit text.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="card" aria-labelledby="submit-heading">
      <div className="card-header">
        <div>
          <h2 id="submit-heading" className="card-title">Send Text</h2>
          <p className="card-description">
            Submit text from this device. Only one active temporary snippet is held at a time.
          </p>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {lastSubmitted && !error && (
        <div className="alert alert-success" role="status">
          <p className="alert-title">Text stored on server</p>
          <p className="alert-meta">
            Submitted: {formatTimestamp(lastSubmitted.submittedAt)} · Expires: {formatTimestamp(lastSubmitted.expiresAt)}
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="field-group">
          <div className="field-label-row">
            <label htmlFor="share-text" className="field-label">
              Text content
            </label>
            <span
              className={`char-count ${isTooLong ? 'char-count--error' : isNearLimit ? 'char-count--warn' : ''}`}
              aria-live="polite"
            >
              {charCount.toLocaleString()} / {maxMessageLength.toLocaleString()}
            </span>
          </div>
          <textarea
            id="share-text"
            className="text-area"
            placeholder="Paste or type text to share with another device…"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (error) setError('');
            }}
            disabled={isSubmitting}
          />
        </div>

        <div className="controls-row">
          <div className="ttl-group">
            <label htmlFor="ttl-select">Expires after</label>
            <select
              id="ttl-select"
              className="select-input select-input--compact"
              value={ttlSeconds}
              onChange={(e) => setTtlSeconds(Number(e.target.value))}
              disabled={isSubmitting}
            >
              {ttlOptions.map((opt) => (
                <option key={opt.seconds} value={opt.seconds}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="button-group">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setText('');
                setError('');
              }}
              disabled={isSubmitting || text.length === 0}
            >
              Clear Input
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSubmitting || trimmedLength === 0 || isTooLong}
            >
              {isSubmitting ? 'Submitting…' : 'Submit Text'}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}

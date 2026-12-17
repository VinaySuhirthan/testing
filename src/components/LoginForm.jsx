import { useState } from 'react';

export function LoginForm({ onLogin, isSubmitting, errorMessage }) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [validationError, setValidationError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    if (!password) {
      setValidationError('Enter your access password.');
      return;
    }
    setValidationError('');
    await onLogin(password);
  }

  const displayError = validationError || errorMessage;

  return (
    <div className="login-wrap">
      <section className="card" aria-labelledby="unlock-heading">
        <div className="card-header">
          <div>
            <h2 id="unlock-heading" className="card-title">Unlock Session</h2>
            <p className="card-description">
              Enter your personal access password to send or retrieve temporary text across your devices.
            </p>
          </div>
        </div>

        {displayError && (
          <div className="alert alert-error" role="alert">
            {displayError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="field-group">
            <label htmlFor="access-password" className="field-label">
              Access password
            </label>
            <div className="input-wrap">
              <input
                id="access-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                className="text-input text-input--with-toggle"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (validationError) setValidationError('');
                }}
                autoComplete="current-password"
                autoFocus
                required
                disabled={isSubmitting}
              />
              <button
                type="button"
                className="toggle-visibility-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%' }}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Verifying…' : 'Unlock'}
          </button>
        </form>
      </section>
    </div>
  );
}

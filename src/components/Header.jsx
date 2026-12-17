export function Header({ authenticated, onLogout, isLoggingOut }) {
  return (
    <header className="app-header">
      <div className="header-inner">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>
          <div>
            <h1 className="brand-title">Testing</h1>
            <p className="brand-subtitle">Personal temporary text transfer</p>
          </div>
        </div>

        <div className="header-actions">
          <span
            className={`status-pill ${authenticated ? 'status-pill--unlocked' : ''}`}
            aria-label={`Session status: ${authenticated ? 'Unlocked' : 'Locked'}`}
          >
            <span aria-hidden="true">{authenticated ? '●' : '○'}</span>
            <span>{authenticated ? 'Unlocked' : 'Locked'}</span>
          </span>

          {authenticated && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onLogout}
              disabled={isLoggingOut}
            >
              {isLoggingOut ? 'Locking…' : 'Lock Session'}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Header } from './components/Header.jsx';
import { LoginForm } from './components/LoginForm.jsx';
import { RetrievePanel } from './components/RetrievePanel.jsx';
import { SubmitPanel } from './components/SubmitPanel.jsx';
import {
  getSession,
  loginWithPassword,
  logoutSession,
} from './lib/api.js';

const DEFAULT_LIMITS = {
  maxMessageLength: 10000,
  defaultTtlSeconds: 900,
  maxTtlSeconds: 86400,
};

export function App() {
  const [authState, setAuthState] = useState({
    loading: true,
    authenticated: false,
    limits: DEFAULT_LIMITS,
  });
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const data = await getSession();
        if (!active) return;
        if (data.authenticated) {
          setAuthState({
            loading: false,
            authenticated: true,
            limits: {
              maxMessageLength: data.maxMessageLength ?? DEFAULT_LIMITS.maxMessageLength,
              defaultTtlSeconds: data.defaultTtlSeconds ?? DEFAULT_LIMITS.defaultTtlSeconds,
              maxTtlSeconds: data.maxTtlSeconds ?? DEFAULT_LIMITS.maxTtlSeconds,
            },
          });
        } else {
          setAuthState({
            loading: false,
            authenticated: false,
            limits: DEFAULT_LIMITS,
          });
        }
      } catch (err) {
        if (!active) return;
        setAuthState({
          loading: false,
          authenticated: false,
          limits: DEFAULT_LIMITS,
        });
        setLoginError(err instanceof Error ? err.message : 'Unable to reach server.');
      }
    }

    checkSession();
    return () => {
      active = false;
    };
  }, []);

  async function handleLogin(password) {
    setLoginError('');
    setIsLoggingIn(true);
    try {
      const data = await loginWithPassword(password);
      setAuthState({
        loading: false,
        authenticated: Boolean(data.authenticated),
        limits: {
          maxMessageLength: data.maxMessageLength ?? DEFAULT_LIMITS.maxMessageLength,
          defaultTtlSeconds: data.defaultTtlSeconds ?? DEFAULT_LIMITS.defaultTtlSeconds,
          maxTtlSeconds: data.maxTtlSeconds ?? DEFAULT_LIMITS.maxTtlSeconds,
        },
      });
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setIsLoggingIn(false);
    }
  }

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logoutSession();
    } catch {
      // Clear local session state even if network request fails.
    } finally {
      setAuthState({
        loading: false,
        authenticated: false,
        limits: DEFAULT_LIMITS,
      });
      setLoginError('');
      setIsLoggingOut(false);
    }
  }

  const handleUnauthorized = useCallback(() => {
    setAuthState((prev) => ({
      ...prev,
      authenticated: false,
    }));
    setLoginError('Your session has expired. Please unlock again.');
  }, []);

  return (
    <div className="app-shell">
      <Header
        authenticated={authState.authenticated}
        onLogout={handleLogout}
        isLoggingOut={isLoggingOut}
      />

      <main className="main-content">
        {authState.loading ? (
          <div className="login-wrap">
            <div className="card">
              <div className="skeleton-block" role="status" aria-busy="true" aria-label="Checking session" />
            </div>
          </div>
        ) : !authState.authenticated ? (
          <LoginForm
            onLogin={handleLogin}
            isSubmitting={isLoggingIn}
            errorMessage={loginError}
          />
        ) : (
          <div className="workspace-grid">
            <SubmitPanel
              maxMessageLength={authState.limits.maxMessageLength}
              defaultTtlSeconds={authState.limits.defaultTtlSeconds}
              maxTtlSeconds={authState.limits.maxTtlSeconds}
              onUnauthorized={handleUnauthorized}
            />
            <RetrievePanel onUnauthorized={handleUnauthorized} />
          </div>
        )}
      </main>

      <footer className="app-footer">
        <span>Testing · Personal temporary text transfer</span>
        <span>Messages expire automatically and are never logged</span>
      </footer>
    </div>
  );
}

export default App;

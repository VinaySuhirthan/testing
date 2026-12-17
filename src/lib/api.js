export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message = data && typeof data.error === 'string'
      ? data.error
      : `Request failed (${response.status}).`;
    throw new ApiError(response.status, message);
  }

  return data;
}

export function getSession() {
  return requestJson('/api/auth/session', { method: 'GET' });
}

export function loginWithPassword(password) {
  return requestJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
}

export function logoutSession() {
  return requestJson('/api/auth/logout', {
    method: 'POST',
  });
}

export function submitMessage({ text, ttlSeconds }) {
  return requestJson('/api/messages', {
    method: 'POST',
    body: JSON.stringify({ text, ttlSeconds }),
  });
}

export function retrieveLatestMessage() {
  return requestJson('/api/messages', {
    method: 'GET',
  });
}

export function clearStoredMessage() {
  return requestJson('/api/messages', {
    method: 'DELETE',
  });
}

export class ConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConfigError';
  }
}

function parsePositiveInt(rawValue, fallback, min, max) {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return fallback;
  }
  const parsed = Number.parseInt(String(rawValue), 10);
  if (!Number.isFinite(parsed) || parsed < min) {
    return fallback;
  }
  return Math.min(parsed, max);
}

/**
 * Loads and validates server configuration from environment variables.
 * Never returns or logs secret values in error messages.
 */
export function getConfig(env = process.env) {
  const accessPassword = typeof env.APP_ACCESS_PASSWORD === 'string'
    ? env.APP_ACCESS_PASSWORD
    : '';
  const sessionSecret = typeof env.SESSION_SECRET === 'string'
    ? env.SESSION_SECRET
    : '';

  if (!accessPassword) {
    throw new ConfigError('Missing required server configuration: APP_ACCESS_PASSWORD');
  }
  if (!sessionSecret) {
    throw new ConfigError('Missing required server configuration: SESSION_SECRET');
  }

  const maxTtlSeconds = parsePositiveInt(env.MAX_TTL_SECONDS, 86400, 60, 604800);
  const messageTtlSeconds = parsePositiveInt(
    env.MESSAGE_TTL_SECONDS,
    Math.min(900, maxTtlSeconds),
    10,
    maxTtlSeconds
  );
  const maxMessageLength = parsePositiveInt(env.MAX_MESSAGE_LENGTH, 10000, 1, 100000);
  const sessionTtlSeconds = parsePositiveInt(env.SESSION_TTL_SECONDS, 43200, 300, 604800);

  return Object.freeze({
    accessPassword,
    sessionSecret,
    messageTtlSeconds,
    maxTtlSeconds,
    maxMessageLength,
    sessionTtlSeconds,
    isProduction: env.NODE_ENV === 'production' || env.VERCEL === '1',
  });
}

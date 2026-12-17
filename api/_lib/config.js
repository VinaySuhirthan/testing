import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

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

export function parseDotEnv(content) {
  const result = {};
  if (typeof content !== 'string' || !content) {
    return result;
  }

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }

    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }

    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (key) {
      result[key] = value;
    }
  }

  return result;
}

function readDotEnvFile() {
  try {
    const content = readFileSync(new URL('../../.env', import.meta.url), 'utf8');
    return parseDotEnv(content);
  } catch {
    // Fallback for environments where import.meta.url path differs.
  }

  try {
    const content = readFileSync(resolve(process.cwd(), '.env'), 'utf8');
    return parseDotEnv(content);
  } catch {
    return {};
  }
}

/**
 * Loads and validates server configuration from environment variables,
 * falling back to the repository .env file when process.env does not
 * define the values (e.g. serverless runtimes without dashboard env vars).
 * Never returns or logs secret values in error messages.
 */
export function getConfig(env = process.env) {
  const effectiveEnv = env === process.env
    ? { ...readDotEnvFile(), ...env }
    : env;

  const accessPassword = typeof effectiveEnv.APP_ACCESS_PASSWORD === 'string'
    ? effectiveEnv.APP_ACCESS_PASSWORD
    : '';
  const sessionSecret = typeof effectiveEnv.SESSION_SECRET === 'string'
    ? effectiveEnv.SESSION_SECRET
    : '';

  if (!accessPassword) {
    throw new ConfigError('Missing required server configuration: APP_ACCESS_PASSWORD');
  }
  if (!sessionSecret) {
    throw new ConfigError('Missing required server configuration: SESSION_SECRET');
  }

  const maxTtlSeconds = parsePositiveInt(effectiveEnv.MAX_TTL_SECONDS, 86400, 60, 604800);
  const messageTtlSeconds = parsePositiveInt(
    effectiveEnv.MESSAGE_TTL_SECONDS,
    Math.min(900, maxTtlSeconds),
    10,
    maxTtlSeconds
  );
  const maxMessageLength = parsePositiveInt(effectiveEnv.MAX_MESSAGE_LENGTH, 10000, 1, 100000);
  const sessionTtlSeconds = parsePositiveInt(effectiveEnv.SESSION_TTL_SECONDS, 43200, 300, 604800);

  return Object.freeze({
    accessPassword,
    sessionSecret,
    messageTtlSeconds,
    maxTtlSeconds,
    maxMessageLength,
    sessionTtlSeconds,
    isProduction: effectiveEnv.NODE_ENV === 'production' || effectiveEnv.VERCEL === '1',
  });
}

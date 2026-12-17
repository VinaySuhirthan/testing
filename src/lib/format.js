export function formatTimestamp(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

export function formatRemainingTime(expiresAtIso, nowMs = Date.now()) {
  if (!expiresAtIso) return '—';
  const expiresMs = new Date(expiresAtIso).getTime();
  if (Number.isNaN(expiresMs)) return '—';

  const diffSeconds = Math.max(0, Math.floor((expiresMs - nowMs) / 1000));
  if (diffSeconds === 0) return 'Expired';

  const hours = Math.floor(diffSeconds / 3600);
  const minutes = Math.floor((diffSeconds % 3600) / 60);
  const seconds = diffSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m remaining`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds}s remaining`;
  }
  return `${seconds}s remaining`;
}

export function buildTtlOptions(defaultTtlSeconds, maxTtlSeconds) {
  const presets = [
    { seconds: 300, label: '5 minutes' },
    { seconds: 900, label: '15 minutes' },
    { seconds: 3600, label: '1 hour' },
    { seconds: 21600, label: '6 hours' },
    { seconds: 86400, label: '24 hours' },
  ].filter((opt) => opt.seconds <= maxTtlSeconds);

  if (!presets.some((opt) => opt.seconds === defaultTtlSeconds)) {
    const mins = Math.round(defaultTtlSeconds / 60);
    const label = defaultTtlSeconds < 60
      ? `${defaultTtlSeconds} seconds`
      : `${mins} minute${mins === 1 ? '' : 's'}`;
    presets.push({ seconds: defaultTtlSeconds, label });
    presets.sort((a, b) => a.seconds - b.seconds);
  }

  return presets.map((opt) => ({
    ...opt,
    label: opt.seconds === defaultTtlSeconds ? `${opt.label} (default)` : opt.label,
  }));
}

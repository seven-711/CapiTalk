/** Format an epoch timestamp or ISO date string into a compact relative age label. */
export function formatRelativeTime(
  timestamp?: number | string | null,
  currentNow: number = Date.now(),
  options?: { lowercaseJustNow?: boolean; maxUnit?: 'days' | 'years' }
): string {
  const justNow = options?.lowercaseJustNow ? 'just now' : 'Just now';
  if (!timestamp) return justNow;

  const numTimestamp =
    typeof timestamp === 'string' ? Number(timestamp) || Date.parse(timestamp) : timestamp;
  if (!numTimestamp || Number.isNaN(numTimestamp)) return justNow;

  const diffSeconds = Math.max(0, Math.floor((currentNow - numTimestamp) / 1000));
  if (diffSeconds < 45) return justNow;

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (options?.maxUnit === 'days' || diffDays < 7) return `${diffDays}d ago`;

  const diffWeeks = Math.floor(diffDays / 7);
  if (diffWeeks < 4) return `${diffWeeks}w ago`;

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths}mo ago`;

  const diffYears = Math.floor(diffDays / 365);
  return `${diffYears}y ago`;
}

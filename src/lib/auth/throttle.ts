type Bucket = { failures: number; resetAt: number };

const globalThrottle = globalThis as unknown as { __mgThrottle?: Map<string, Bucket> };

function buckets(): Map<string, Bucket> {
  globalThrottle.__mgThrottle ??= new Map();
  return globalThrottle.__mgThrottle;
}

/**
 * Counts failed sign-ins per email+IP. This is per-instance state, so it is a
 * speed bump rather than a wall — the hard guard is the scrypt cost itself.
 */
export function throttleCheck(key: string, limit = 8, windowMs = 15 * 60 * 1000): { ok: boolean; minutes: number } {
  const bucket = buckets().get(key);
  if (!bucket) return { ok: true, minutes: 0 };
  if (bucket.resetAt <= Date.now()) {
    buckets().delete(key);
    return { ok: true, minutes: 0 };
  }
  if (bucket.failures < limit) return { ok: true, minutes: 0 };
  return { ok: false, minutes: Math.max(1, Math.ceil((bucket.resetAt - Date.now()) / 60_000)) };
}

export function throttleFail(key: string, windowMs = 15 * 60 * 1000): void {
  const bucket = buckets().get(key);
  if (!bucket || bucket.resetAt <= Date.now()) {
    buckets().set(key, { failures: 1, resetAt: Date.now() + windowMs });
    return;
  }
  bucket.failures += 1;
}

export function throttleClear(key: string): void {
  buckets().delete(key);
}

export function resetThrottle(): void {
  buckets().clear();
}

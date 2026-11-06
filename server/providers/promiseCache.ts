type CacheOptions = {
  ttlMs: number
  now?: () => number
  /** Keep at most this many entries, dropping the oldest. For keys a client chooses, like a clicked point. */
  maxEntries?: number
}

// Caches the promise, not the value, so concurrent requests share one upstream call.
export function createPromiseCache<T>({ ttlMs, now = Date.now, maxEntries = Infinity }: CacheOptions) {
  // A Map keeps insertion order, so its first key is always the oldest entry.
  const entries = new Map<string, { expiresAt: number; value: Promise<T> }>()

  return function cached(key: string, load: () => Promise<T>): Promise<T> {
    const entry = entries.get(key)
    if (entry && entry.expiresAt > now()) return entry.value

    const value = load()
    entries.delete(key)
    entries.set(key, { expiresAt: now() + ttlMs, value })
    if (entries.size > maxEntries) {
      const oldest = entries.keys().next().value
      if (oldest !== undefined) entries.delete(oldest)
    }
    // Failures are not cached, or every client would see the error for the whole window.
    value.catch(() => {
      if (entries.get(key)?.value === value) entries.delete(key)
    })
    return value
  }
}

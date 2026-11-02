type CacheOptions = { ttlMs: number; now?: () => number }

// Caches the promise, not the value, so concurrent requests share one upstream call.
export function createPromiseCache<T>({ ttlMs, now = Date.now }: CacheOptions) {
  const entries = new Map<string, { expiresAt: number; value: Promise<T> }>()

  return function cached(key: string, load: () => Promise<T>): Promise<T> {
    const entry = entries.get(key)
    if (entry && entry.expiresAt > now()) return entry.value

    const value = load()
    entries.set(key, { expiresAt: now() + ttlMs, value })
    // Failures are not cached, or every client would see the error for the whole window.
    value.catch(() => {
      if (entries.get(key)?.value === value) entries.delete(key)
    })
    return value
  }
}

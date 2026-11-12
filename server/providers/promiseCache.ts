type CacheOptions = {
  ttlMs: number
  now?: () => number
  maxEntries?: number
}

export function createPromiseCache<T>({ ttlMs, now = Date.now, maxEntries = Infinity }: CacheOptions) {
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
    value.catch(() => {
      if (entries.get(key)?.value === value) entries.delete(key)
    })
    return value
  }
}

import { UpstreamError } from './errors.ts'

export type FetchJsonOptions = {
  fetch: typeof fetch
  timeoutMs: number
  maxBytes: number
  source: string
}

/** Delay-seconds integer only; ignore HTTP-date forms and unparsable values. */
function retryAfterSecFrom(headers: Headers): number | undefined {
  const raw = headers.get('retry-after')
  if (raw === null) return undefined
  const trimmed = raw.trim()
  if (!/^\d+$/.test(trimmed)) return undefined
  return Number(trimmed)
}

export async function fetchText(
  url: string,
  { fetch, timeoutMs, maxBytes, source }: FetchJsonOptions,
  accept = 'application/json',
): Promise<string> {
  let res: Response
  try {
    res = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { accept, 'user-agent': 'airspace-lab (portfolio project)' },
    })
  } catch (cause) {
    // status 0 = no HTTP response (timeout/network)
    throw new UpstreamError(`${source} request failed or timed out`, {
      cause,
      status: 0,
      retryable: true,
    })
  }
  // 204 is a success with an empty body. Callers would otherwise report invalid JSON and hide that the feed had nothing.
  if (res.status === 204) throw new UpstreamError(`${source} returned no data`)
  if (!res.ok) {
    const retryAfterSec = res.status === 429 ? retryAfterSecFrom(res.headers) : undefined
    const retryable = res.status === 429 || res.status >= 500
    throw new UpstreamError(`${source} responded ${res.status}`, {
      status: res.status,
      retryable,
      ...(retryAfterSec !== undefined ? { retryAfterSec } : {}),
    })
  }

  const declaredLength = Number(res.headers.get('content-length') ?? 0)
  if (declaredLength > maxBytes) throw new UpstreamError(`${source} response too large`)
  let text: string
  try {
    text = await res.text()
  } catch (cause) {
    // Same AbortSignal covers the body; a stall after headers is still "no usable response".
    throw new UpstreamError(`${source} request failed or timed out`, {
      cause,
      status: 0,
      retryable: true,
    })
  }
  if (text.length > maxBytes) throw new UpstreamError(`${source} response too large`)
  return text
}

export async function fetchJson(url: string, options: FetchJsonOptions): Promise<unknown> {
  const text = await fetchText(url, options)
  try {
    return JSON.parse(text)
  } catch (cause) {
    throw new UpstreamError(`${options.source} sent invalid JSON`, { cause })
  }
}

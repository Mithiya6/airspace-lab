import { UpstreamError } from './errors.ts'

type FetchJsonOptions = {
  fetch: typeof fetch
  timeoutMs: number
  maxBytes: number
  /** Names the source in error messages, e.g. "adsb.lol". */
  source: string
}

export async function fetchJson(url: string, { fetch, timeoutMs, maxBytes, source }: FetchJsonOptions): Promise<unknown> {
  let res: Response
  try {
    res = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { accept: 'application/json', 'user-agent': 'airspace-lab (portfolio project)' },
    })
  } catch (cause) {
    throw new UpstreamError(`${source} request failed or timed out`, { cause })
  }
  if (!res.ok) throw new UpstreamError(`${source} responded ${res.status}`)

  const declaredLength = Number(res.headers.get('content-length') ?? 0)
  if (declaredLength > maxBytes) throw new UpstreamError(`${source} response too large`)
  const text = await res.text()
  if (text.length > maxBytes) throw new UpstreamError(`${source} response too large`)

  try {
    return JSON.parse(text)
  } catch (cause) {
    throw new UpstreamError(`${source} sent invalid JSON`, { cause })
  }
}

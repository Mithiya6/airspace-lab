import { UpstreamError } from './errors.ts'

export type FetchJsonOptions = {
  fetch: typeof fetch
  timeoutMs: number
  maxBytes: number
  /** Names the source in error messages, e.g. "adsb.lol". */
  source: string
}

/** The body as text, with the same timeout, size limit and errors as `fetchJson`. For non-JSON sources. */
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
    throw new UpstreamError(`${source} request failed or timed out`, { cause })
  }
  if (!res.ok) throw new UpstreamError(`${source} responded ${res.status}`)

  const declaredLength = Number(res.headers.get('content-length') ?? 0)
  if (declaredLength > maxBytes) throw new UpstreamError(`${source} response too large`)
  const text = await res.text()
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

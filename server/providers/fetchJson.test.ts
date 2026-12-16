import { describe, expect, it } from 'vitest'
import { UpstreamError } from './errors.ts'
import { fetchJson } from './fetchJson.ts'

const opts = {
  timeoutMs: 1000,
  maxBytes: 1_000_000,
  source: 'test-upstream',
}

describe('fetchJson UpstreamError status', () => {
  it('sets status and retryAfterSec on 429 with delay-seconds Retry-After', async () => {
    await expect(
      fetchJson('https://example.test/', {
        ...opts,
        fetch: () =>
          Promise.resolve(new Response('busy', { status: 429, headers: { 'Retry-After': '3' } })),
      }),
    ).rejects.toMatchObject({
      name: 'UpstreamError',
      status: 429,
      retryAfterSec: 3,
    })
  })

  it('sets status 0 on network/timeout with no HTTP response', async () => {
    await expect(
      fetchJson('https://example.test/', {
        ...opts,
        fetch: () => Promise.reject(new Error('aborted')),
      }),
    ).rejects.toSatisfy((err: unknown) => err instanceof UpstreamError && err.status === 0 && err.retryAfterSec === undefined)
  })

  it('sets status 0 when the body read fails after headers', async () => {
    const res = new Response('unused', { status: 200 })
    Object.defineProperty(res, 'text', {
      value: () => Promise.reject(new DOMException('The operation was aborted.', 'AbortError')),
    })
    await expect(
      fetchJson('https://example.test/', {
        ...opts,
        fetch: () => Promise.resolve(res),
      }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof UpstreamError && err.status === 0 && err.message.includes('request failed or timed out'),
    )
  })

  it('leaves status unset on invalid JSON', async () => {
    await expect(
      fetchJson('https://example.test/', {
        ...opts,
        fetch: () => Promise.resolve(new Response('not-json', { status: 200, headers: { 'content-type': 'application/json' } })),
      }),
    ).rejects.toSatisfy((err: unknown) => err instanceof UpstreamError && err.status === undefined)
  })

  it('ignores HTTP-date Retry-After on 429', async () => {
    await expect(
      fetchJson('https://example.test/', {
        ...opts,
        fetch: () =>
          Promise.resolve(
            new Response('busy', {
              status: 429,
              headers: { 'Retry-After': 'Wed, 21 Oct 2015 07:28:00 GMT' },
            }),
          ),
      }),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof UpstreamError && err.status === 429 && err.retryAfterSec === undefined,
    )
  })
})

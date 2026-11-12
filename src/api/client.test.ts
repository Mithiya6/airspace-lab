import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { server } from '../test/msw/server.ts'
import { apiFetch, ApiRequestError } from './client.ts'

const Thing = z.object({ id: z.number() })

describe('apiFetch', () => {
  it('returns the parsed body when it matches the schema', async () => {
    server.use(http.get('*/api/thing', () => HttpResponse.json({ id: 1 })))

    await expect(apiFetch('/api/thing', Thing)).resolves.toEqual({ id: 1 })
  })

  it('throws with the code and message from an ApiError body', async () => {
    server.use(
      http.get('*/api/thing', () =>
        HttpResponse.json({ error: { code: 'not_found', message: 'No thing' } }, { status: 404 }),
      ),
    )

    await expect(apiFetch('/api/thing', Thing)).rejects.toMatchObject({
      name: 'ApiRequestError',
      status: 404,
      code: 'not_found',
      message: 'No thing',
    })
  })

  it('throws http_error when an error response has no JSON body', async () => {
    server.use(http.get('*/api/thing', () => new HttpResponse(null, { status: 502 })))

    await expect(apiFetch('/api/thing', Thing)).rejects.toMatchObject({ status: 502, code: 'http_error' })
  })

  it('throws invalid_response when a 200 body breaks the contract', async () => {
    server.use(http.get('*/api/thing', () => HttpResponse.json({ id: 'one' })))

    const error = await apiFetch('/api/thing', Thing).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiRequestError)
    expect(error).toMatchObject({ code: 'invalid_response' })
  })
})

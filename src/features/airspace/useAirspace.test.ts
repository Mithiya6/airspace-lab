import { waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../../test/msw/server.ts'
import { renderHookWithQuery } from '../../test/render.tsx'
import { useAirspace } from './useAirspace.ts'

describe('useAirspace', () => {
  it('loads the zones for the active region', async () => {
    const { result } = renderHookWithQuery(() => useAirspace())

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.zones.map((z) => z.ident)).toEqual(['HWD'])
  })

  it('reports an error when the BFF fails', async () => {
    server.use(http.get('*/api/airspace', () => new HttpResponse(null, { status: 502 })))
    const { result } = renderHookWithQuery(() => useAirspace())

    await waitFor(() => expect(result.current.isError).toBe(true))
  })

  it('rejects a body that does not match the schema', async () => {
    server.use(http.get('*/api/airspace', () => HttpResponse.json({ source: 'faa', zones: 'nope' })))
    const { result } = renderHookWithQuery(() => useAirspace())

    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})

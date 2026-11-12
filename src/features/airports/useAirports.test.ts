import { waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { loadState } from '../../shared/loadState.ts'
import { server } from '../../test/msw/server.ts'
import { renderHookWithQuery } from '../../test/render.tsx'
import { useAirports } from './useAirports.ts'

describe('useAirports', () => {
  it('loads the airports for the active region', async () => {
    const { result } = renderHookWithQuery(() => useAirports())

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.airports.map((airport) => airport.ident)).toEqual(['SFO', 'JMC'])
    expect(loadState(result.current, ({ airports }) => airports).status).toBe('ready')
  })

  it('reports an error when the BFF fails', async () => {
    server.use(http.get('*/api/airports', () => new HttpResponse(null, { status: 502 })))
    const { result } = renderHookWithQuery(() => useAirports())

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(loadState(result.current)).toEqual({ status: 'error' })
  })

  it('treats a failed refetch as error even with older airports still in hand', async () => {
    const { result } = renderHookWithQuery(() => useAirports())
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    server.use(http.get('*/api/airports', () => new HttpResponse(null, { status: 502 })))
    await result.current.refetch()

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.data?.airports[0]?.ident).toBe('SFO')
    expect(loadState(result.current, ({ airports }) => airports)).toEqual({ status: 'error' })
  })
})

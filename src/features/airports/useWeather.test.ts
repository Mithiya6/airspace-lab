import { waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { loadState } from '../../shared/loadState.ts'
import { server } from '../../test/msw/server.ts'
import { renderHookWithQuery } from '../../test/render.tsx'
import { useWeather } from './useWeather.ts'

describe('useWeather', () => {
  it('loads the METARs for the active region', async () => {
    const { result } = renderHookWithQuery(() => useWeather())

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.metars.map((metar) => metar.icao)).toEqual(['KSFO'])
    expect(result.current.data?.metars[0]?.visibilityAtLeast).toBe(true)
    expect(loadState(result.current, ({ metars }) => metars).status).toBe('ready')
  })

  it('reports an error when the BFF fails', async () => {
    server.use(http.get('*/api/weather', () => new HttpResponse(null, { status: 502 })))
    const { result } = renderHookWithQuery(() => useWeather())

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(loadState(result.current)).toEqual({ status: 'error' })
  })

  it('treats a failed refetch as error even with an older METAR still in hand', async () => {
    const { result } = renderHookWithQuery(() => useWeather())
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    server.use(http.get('*/api/weather', () => new HttpResponse(null, { status: 502 })))
    await result.current.refetch()

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.data?.metars[0]?.icao).toBe('KSFO')
    expect(loadState(result.current, ({ metars }) => metars)).toEqual({ status: 'error' })
  })
})

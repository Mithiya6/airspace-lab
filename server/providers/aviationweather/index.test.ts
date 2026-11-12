import type { Bounds } from '@common/geo.ts'
import { describe, expect, it, vi } from 'vitest'
import { UpstreamError } from '../errors.ts'
import { createAviationWeatherProvider, metarQueryUrl } from './index.ts'

const BAY_AREA: Bounds = [
  [-123.2, 36.9],
  [-121.4, 38.4],
]

const ksfo = {
  icaoId: 'KSFO',
  obsTime: 1794466560,
  rawOb: 'METAR KSFO 120656Z 00000KT 10SM CLR 15/11 A2992 RMK AO2 SLP131 T01500106',
  lat: 37.6196,
  lon: -122.3656,
  wdir: 0,
  wspd: 0,
  visib: '10+',
  altim: 1013.3,
  temp: 15,
  dewp: 10.6,
  clouds: [],
  fltCat: 'VFR',
}

function fakeFetch(response: () => Response | Promise<Response>) {
  return vi.fn<typeof fetch>(async () => response())
}

describe('metarQueryUrl', () => {
  it('asks for the box as latitude then longitude', () => {
    const url = new URL(metarQueryUrl(BAY_AREA))

    expect(url.pathname).toBe('/api/data/metar')
    expect(url.searchParams.get('bbox')).toBe('36.9,-123.2,38.4,-121.4')
    expect(url.searchParams.get('format')).toBe('json')
  })
})

describe('createAviationWeatherProvider', () => {
  it('returns a normalised snapshot and names the project in the user agent', async () => {
    const fetch = fakeFetch(() => Response.json([ksfo]))
    const snapshot = await createAviationWeatherProvider({ fetch, now: () => 0 }).getWeather(BAY_AREA)

    expect(snapshot.metars).toHaveLength(1)
    expect(snapshot.metars[0]?.icao).toBe('KSFO')
    expect(snapshot.metars[0]?.visibilityAtLeast).toBe(true)
    expect(snapshot.fetchedAt).toBe('1970-01-01T00:00:00.000Z')
    expect(fetch).toHaveBeenCalledWith(
      metarQueryUrl(BAY_AREA),
      expect.objectContaining({
        headers: expect.objectContaining({ 'user-agent': 'airspace-lab (portfolio project)' }),
      }),
    )
  })

  it('reuses one upstream call for five minutes', async () => {
    let time = 0
    const fetch = fakeFetch(() => Response.json([ksfo]))
    const provider = createAviationWeatherProvider({ fetch, now: () => time })

    await provider.getWeather(BAY_AREA)
    time = 4 * 60 * 1000
    await provider.getWeather(BAY_AREA)
    expect(fetch).toHaveBeenCalledTimes(1)

    time = 6 * 60 * 1000
    await provider.getWeather(BAY_AREA)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('drops a bad observation and keeps a usable one', async () => {
    const snapshot = await createAviationWeatherProvider({
      fetch: fakeFetch(() => Response.json([ksfo, { ...ksfo, icaoId: 'NO' }])),
    }).getWeather(BAY_AREA)

    expect(snapshot.metars.map((metar) => metar.icao)).toEqual(['KSFO'])
  })

  it.each([
    ['an empty list', () => Response.json([])],
    ['every observation unusable', () => Response.json([{ icaoId: 'NO' }])],
    ['a payload that is not a list', () => Response.json({ error: 'bad' })],
    ['no data', () => new Response(null, { status: 204 })],
    ['an upstream error', () => new Response('no', { status: 500 })],
  ])('throws UpstreamError on %s', async (_label, response) => {
    const provider = createAviationWeatherProvider({ fetch: fakeFetch(response) })
    await expect(provider.getWeather(BAY_AREA)).rejects.toBeInstanceOf(UpstreamError)
  })

  it('does not cache a failure', async () => {
    const fetch = fakeFetch(() => new Response(null, { status: 204 }))
    const provider = createAviationWeatherProvider({ fetch, now: () => 0 })

    await expect(provider.getWeather(BAY_AREA)).rejects.toBeInstanceOf(UpstreamError)
    fetch.mockImplementation(async () => Response.json([ksfo]))
    await expect(provider.getWeather(BAY_AREA)).resolves.toMatchObject({ metars: [{ icao: 'KSFO' }] })
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})

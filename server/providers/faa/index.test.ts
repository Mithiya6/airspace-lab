import type { Bounds } from '@common/geo.ts'
import { describe, expect, it, vi } from 'vitest'
import { UpstreamError } from '../errors.ts'
import { airspaceQueryUrl, createFaaAirspaceProvider } from './index.ts'

const BAY_AREA: Bounds = [
  [-123.2, 36.9],
  [-121.4, 38.4],
]

const body = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-122.4, 37.6],
            [-122.3, 37.6],
            [-122.3, 37.7],
            [-122.4, 37.6],
          ],
        ],
      },
      properties: {
        GLOBAL_ID: 'ABC',
        IDENT: 'OAK',
        NAME: 'METROPOLITAN OAKLAND AIRPORT CLASS C',
        CLASS: 'C',
        UPPER_DESC: 'TI',
        UPPER_VAL: 4000,
        UPPER_UOM: 'FT',
        UPPER_CODE: 'MSL',
        LOWER_VAL: 0,
        LOWER_UOM: 'FT',
        LOWER_CODE: 'SFC',
        WKHR_CODE: 'H24',
      },
    },
  ],
}

function fakeFetch(response: () => Response | Promise<Response>) {
  return vi.fn<typeof fetch>(async () => response())
}

describe('airspaceQueryUrl', () => {
  it('asks for simplified Class B, C and D GeoJSON inside the box', () => {
    const url = new URL(airspaceQueryUrl(BAY_AREA))

    expect(url.searchParams.get('where')).toBe("CLASS IN ('B','C','D')")
    expect(url.searchParams.get('geometry')).toBe('-123.2,36.9,-121.4,38.4')
    expect(url.searchParams.get('maxAllowableOffset')).toBe('0.0003')
    expect(url.searchParams.get('f')).toBe('geojson')
  })
})

describe('createFaaAirspaceProvider', () => {
  it('returns a normalised faa snapshot', async () => {
    const snapshot = await createFaaAirspaceProvider({ fetch: fakeFetch(() => Response.json(body)) }).getSnapshot(BAY_AREA)

    expect(snapshot.source).toBe('faa')
    expect(snapshot.zones).toHaveLength(1)
    expect(snapshot.zones[0]?.ident).toBe('OAK')
  })

  it('reuses one upstream call for a day', async () => {
    let time = 0
    const fetch = fakeFetch(() => Response.json(body))
    const provider = createFaaAirspaceProvider({ fetch, now: () => time })

    await provider.getSnapshot(BAY_AREA)
    time = 23 * 60 * 60 * 1000
    await provider.getSnapshot(BAY_AREA)
    expect(fetch).toHaveBeenCalledTimes(1)

    time = 25 * 60 * 60 * 1000
    await provider.getSnapshot(BAY_AREA)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['a network error', () => Promise.reject(new TypeError('fetch failed'))],
    ['an HTTP error', () => new Response('nope', { status: 500 })],
    ['an ArcGIS error sent with status 200', () => Response.json({ error: { code: 400, message: '' } })],
    ['a truncated result', () => Response.json({ ...body, properties: { exceededTransferLimit: true } })],
  ])('throws UpstreamError on %s', async (_label, response) => {
    const provider = createFaaAirspaceProvider({ fetch: fakeFetch(response) })
    await expect(provider.getSnapshot(BAY_AREA)).rejects.toBeInstanceOf(UpstreamError)
  })
})

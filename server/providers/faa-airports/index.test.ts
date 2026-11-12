import type { Bounds } from '@common/geo.ts'
import { describe, expect, it, vi } from 'vitest'
import { UpstreamError } from '../errors.ts'
import { airportsQueryUrl, createFaaAirportProvider } from './index.ts'

const BAY_AREA: Bounds = [
  [-123.2, 36.9],
  [-121.4, 38.4],
]

const body = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [-122.37543, 37.61881] },
      properties: {
        IDENT: 'SFO',
        ICAO_ID: 'KSFO',
        NAME: 'San Francisco Intl',
        TYPE_CODE: 'AD',
        PRIVATEUSE: 0,
        OPERSTATUS: 'OPERATIONAL',
        MIL_CODE: 'CIVIL',
        ELEVATION: 13.1,
        SERVCITY: 'SAN FRANCISCO',
      },
    },
  ],
}

function fakeFetch(response: () => Response | Promise<Response>) {
  return vi.fn<typeof fetch>(async () => response())
}

describe('airportsQueryUrl', () => {
  it('asks for GeoJSON points inside the box', () => {
    const url = new URL(airportsQueryUrl(BAY_AREA))

    expect(url.pathname).toContain('US_Airport')
    expect(url.searchParams.get('geometry')).toBe('-123.2,36.9,-121.4,38.4')
    expect(url.searchParams.get('outFields')).toContain('ICAO_ID')
    expect(url.searchParams.get('f')).toBe('geojson')
  })
})

describe('createFaaAirportProvider', () => {
  it('returns a normalised snapshot', async () => {
    const snapshot = await createFaaAirportProvider({ fetch: fakeFetch(() => Response.json(body)), now: () => 0 }).getAirports(
      BAY_AREA,
    )

    expect(snapshot.airports).toHaveLength(1)
    expect(snapshot.airports[0]?.ident).toBe('SFO')
    expect(snapshot.fetchedAt).toBe('1970-01-01T00:00:00.000Z')
  })

  it('reuses one upstream call for a day', async () => {
    let time = 0
    const fetch = fakeFetch(() => Response.json(body))
    const provider = createFaaAirportProvider({ fetch, now: () => time })

    await provider.getAirports(BAY_AREA)
    time = 23 * 60 * 60 * 1000
    await provider.getAirports(BAY_AREA)
    expect(fetch).toHaveBeenCalledTimes(1)

    time = 25 * 60 * 60 * 1000
    await provider.getAirports(BAY_AREA)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('returns an empty snapshot when the FAA returns no features', async () => {
    const snapshot = await createFaaAirportProvider({
      fetch: fakeFetch(() => Response.json({ ...body, features: [] })),
    }).getAirports(BAY_AREA)

    expect(snapshot.airports).toEqual([])
  })

  it('throws when every feature is unusable, so an empty list is not cached', async () => {
    const unusable = { ...body.features[0], properties: { ...body.features[0]?.properties, TYPE_CODE: 'ZZ' } }
    const provider = createFaaAirportProvider({ fetch: fakeFetch(() => Response.json({ ...body, features: [unusable] })) })

    await expect(provider.getAirports(BAY_AREA)).rejects.toBeInstanceOf(UpstreamError)
  })

  it.each([
    ['an ArcGIS error sent with status 200', () => Response.json({ error: { code: 400, message: '' } })],
    ['a truncated result', () => Response.json({ ...body, properties: { exceededTransferLimit: true } })],
  ])('throws UpstreamError on %s', async (_label, response) => {
    const provider = createFaaAirportProvider({ fetch: fakeFetch(response) })
    await expect(provider.getAirports(BAY_AREA)).rejects.toBeInstanceOf(UpstreamError)
  })
})

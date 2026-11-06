import type { Bounds } from '@common/geo.ts'
import { describe, expect, it, vi } from 'vitest'
import { UpstreamError } from '../errors.ts'
import { createFaaRestrictionProvider, restrictionQueryUrl } from './index.ts'

const BAY_AREA: Bounds = [
  [-123.2, 36.9],
  [-121.4, 38.4],
]

const ring = [
  [-122.05766, 38.08223],
  [-122.05892, 38.08022],
  [-122.06015, 38.08114],
  [-122.05766, 38.08223],
]

const BODIES = {
  Stadiums: {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [-122.3897, 37.7784] },
        properties: { GLOBAL_ID: 'A', NAME: 'Oracle Park', STATUS_CODE: 'Open' },
      },
    ],
  },
  Part_Time_National_Security_UAS_Flight_Restrictions: {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [ring] },
        properties: { FAA_ID: 'B', Facility: 'Military Ocean Terminal Concord 2', Floor: 'Surface', Ceiling: "400' AGL" },
      },
    ],
  },
  Special_Use_Airspace: {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [ring] },
        properties: {
          GLOBAL_ID: 'C',
          NAME: 'R-2531',
          TYPE_CODE: 'R',
          UPPER_DESC: 'TNI',
          UPPER_VAL: '4000',
          UPPER_UOM: 'FT',
          UPPER_CODE: 'MSL',
          LOWER_VAL: '0',
          LOWER_UOM: 'FT',
          LOWER_CODE: 'SFC',
          TIMESOFUSE: '1000 - 2050, MON - FRI',
        },
      },
    ],
  },
}

type Service = keyof typeof BODIES

function serviceOf(url: string): Service {
  const name = /\/services\/([^/]+)\//.exec(url)?.[1]
  if (name === 'Stadiums' || name === 'Part_Time_National_Security_UAS_Flight_Restrictions' || name === 'Special_Use_Airspace') {
    return name
  }
  throw new Error(`unexpected url ${url}`)
}

/** Answers each layer with its body, unless an override replaces that layer's response. */
function fakeFetch(override: Partial<Record<Service, () => Response | Promise<Response>>> = {}) {
  return vi.fn<typeof fetch>(async (input) => {
    const service = serviceOf(String(input))
    return override[service]?.() ?? Response.json(BODIES[service])
  })
}

describe('restrictionQueryUrl', () => {
  it('asks one layer for simplified GeoJSON inside the box', () => {
    const url = new URL(restrictionQueryUrl('sua', BAY_AREA))

    expect(url.pathname).toContain('/Special_Use_Airspace/FeatureServer/0/query')
    expect(url.searchParams.get('geometry')).toBe('-123.2,36.9,-121.4,38.4')
    expect(url.searchParams.get('outFields')).toContain('TIMESOFUSE')
    expect(url.searchParams.get('f')).toBe('geojson')
  })
})

describe('createFaaRestrictionProvider', () => {
  it('combines the three layers into one faa snapshot', async () => {
    const fetch = fakeFetch()
    const snapshot = await createFaaRestrictionProvider({ fetch }).getRestrictions(BAY_AREA)

    expect(fetch).toHaveBeenCalledTimes(3)
    expect(snapshot.source).toBe('faa')
    expect(snapshot.restrictions.map((r) => r.kind)).toEqual(['stadium', 'security', 'sua'])
  })

  it('reuses one fetch of each layer for a day', async () => {
    let time = 0
    const fetch = fakeFetch()
    const provider = createFaaRestrictionProvider({ fetch, now: () => time })

    await provider.getRestrictions(BAY_AREA)
    time = 23 * 60 * 60 * 1000
    await provider.getRestrictions(BAY_AREA)
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it.each([
    ['a network error', () => Promise.reject(new TypeError('fetch failed'))],
    ['an HTTP error', () => new Response('nope', { status: 500 })],
    ['an ArcGIS error sent with status 200', () => Response.json({ error: { code: 400, message: '' } })],
    ['a truncated result', () => Response.json({ ...BODIES.Special_Use_Airspace, exceededTransferLimit: true })],
  ])('fails as a whole on %s in one layer, rather than looking like "none of that kind"', async (_label, response) => {
    const provider = createFaaRestrictionProvider({ fetch: fakeFetch({ Special_Use_Airspace: response }) })
    await expect(provider.getRestrictions(BAY_AREA)).rejects.toBeInstanceOf(UpstreamError)
  })
})

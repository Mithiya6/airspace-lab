import { TrafficSnapshot } from '@common/aircraft.ts'
import { COLLECT_MAX_MSL_M, toSightings } from '@common/ceilingEvidence.ts'
import type { Bounds } from '@common/geo.ts'
import { describe, expect, it, vi } from 'vitest'
import { UpstreamError } from '../errors.ts'
import { circleCovering, createAdsbLolProvider } from './index.ts'

const BAY_AREA: Bounds = [
  [-123.2, 36.9],
  [-121.4, 38.4],
]

const body = {
  msg: 'No error',
  now: 1793100404002,
  total: 1,
  ctime: 1793100404002,
  ptime: 0,
  ac: [{ hex: 'a36659', flight: 'UPS948  ', lat: 37.7, lon: -122.2, alt_baro: 25, gs: 132.8, seen_pos: 0.3 }],
}

function fakeFetch(response: () => Response | Promise<Response>) {
  return vi.fn<typeof fetch>(async () => response())
}

describe('circleCovering', () => {
  it('centres the circle on the box and reaches its corners', () => {
    const { centre, radiusNm } = circleCovering(BAY_AREA)
    expect(centre[0]).toBeCloseTo(-122.3)
    expect(centre[1]).toBeCloseTo(37.65)
    expect(radiusNm).toBeGreaterThan(55)
    expect(radiusNm).toBeLessThan(65)
  })

  it('caps the radius at adsb.lol’s 250 nm limit', () => {
    expect(
      circleCovering([
        [-130, 20],
        [-60, 55],
      ]).radiusNm,
    ).toBe(250)
  })
})

describe('createAdsbLolProvider', () => {
  it('queries a point and returns a normalised adsblol snapshot', async () => {
    const fetch = fakeFetch(() => Response.json(body))
    const snapshot = await createAdsbLolProvider({ fetch }).getSnapshot(BAY_AREA)

    expect(fetch.mock.calls[0]?.[0]).toMatch(/^https:\/\/api\.adsb\.lol\/v2\/point\/37\.6500\/-122\.3000\/\d+$/)
    expect(snapshot.source).toBe('adsblol')
    expect(snapshot.time).toBe(new Date(body.now).toISOString())
    expect(snapshot.aircraft).toHaveLength(1)
    expect(snapshot.aircraft[0]?.callsign).toBe('UPS948')
    expect(TrafficSnapshot.safeParse(snapshot).success).toBe(true)
  })

  it('shares one upstream call inside the cache window', async () => {
    let time = 0
    const fetch = fakeFetch(() => Response.json(body))
    const provider = createAdsbLolProvider({ fetch, cacheMs: 5000, now: () => time })

    await Promise.all([provider.getSnapshot(BAY_AREA), provider.getSnapshot(BAY_AREA)])
    expect(fetch).toHaveBeenCalledTimes(1)

    time = 5001
    await provider.getSnapshot(BAY_AREA)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('does not cache failures', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('busy', { status: 503 }))
      .mockResolvedValueOnce(Response.json(body))
    const provider = createAdsbLolProvider({ fetch: fetchMock, now: () => 0 })

    await expect(provider.getSnapshot(BAY_AREA)).rejects.toBeInstanceOf(UpstreamError)
    await expect(provider.getSnapshot(BAY_AREA)).resolves.toMatchObject({ source: 'adsblol' })
  })

  it.each([
    ['a network error', () => Promise.reject(new TypeError('fetch failed'))],
    ['an HTTP error', () => new Response('nope', { status: 500 })],
    ['invalid JSON', () => new Response('<html>')],
    ['an unexpected shape', () => Response.json({ hello: 'world' })],
  ])('throws UpstreamError on %s', async (_label, response) => {
    const provider = createAdsbLolProvider({ fetch: fakeFetch(response) })
    await expect(provider.getSnapshot(BAY_AREA)).rejects.toBeInstanceOf(UpstreamError)
    await expect(provider.getLowTraffic(BAY_AREA, COLLECT_MAX_MSL_M)).rejects.toBeInstanceOf(UpstreamError)
  })

  it('returns the same sightings toSightings kept from the full snapshot', async () => {
    const corner = BAY_AREA[0]
    const recorded = {
      now: 1_793_100_404_002,
      ac: [
        { hex: 'a36659', lat: 37.7, lon: -122.2, alt_baro: 1000, seen_pos: 0 },
        { hex: 'a3665a', lat: 37.7, lon: -122.2, alt_baro: 3000, seen_pos: 0 },
        { hex: 'a36662', lat: 37.7, lon: -122.2, alt_baro: -28, seen_pos: 0 },
        { hex: 'a36661', lat: corner[1], lon: corner[0], alt_baro: 500, seen_pos: 0 },
        { hex: 'a3665b', lat: 37.7, lon: -122.2, alt_baro: 3001, seen_pos: 0 },
        { hex: 'a3665c', lat: 37.7, lon: -122.2, alt_baro: 'ground', seen_pos: 0 },
        { hex: 'a3665d', lat: 37.7, lon: -122.2, seen_pos: 0 },
        { hex: 'a36663', lat: 37.7, lon: -122.2, alt_baro: '1000', seen_pos: 0 },
        { hex: 'a3665e', lat: null, lon: -122.2, alt_baro: 500, seen_pos: 0 },
        { hex: 'a3665f', lat: 37.7, lon: -100, alt_baro: 500, seen_pos: 0 },
        { hex: 'a36660', lat: 37.7, lon: -122.2, alt_baro: 800, seen_pos: 61 },
        { hex: 'nothex', lat: 37.7, lon: -122.2, alt_baro: 800, seen_pos: 0 },
        { hex: 42 },
      ],
    }
    const provider = createAdsbLolProvider({ fetch: fakeFetch(() => Response.json(recorded)) })
    const full = await provider.getSnapshot(BAY_AREA)
    const low = await provider.getLowTraffic(BAY_AREA, COLLECT_MAX_MSL_M)
    const observedAt = 1_700_000_000_000

    expect(full.aircraft.map((aircraft) => aircraft.icao24)).toEqual([
      'a36659',
      'a3665a',
      'a36662',
      'a36661',
      'a3665b',
      'a3665c',
      'a3665d',
      'a36663',
    ])
    expect(low.aircraft.map((aircraft) => aircraft.icao24)).toEqual(['a36659', 'a3665a', 'a36662', 'a36661'])
    expect(toSightings(low, BAY_AREA, observedAt)).toEqual(toSightings(full, BAY_AREA, observedAt))
    expect(TrafficSnapshot.safeParse(full).success).toBe(true)
    expect(TrafficSnapshot.safeParse(low).success).toBe(true)
  })
})

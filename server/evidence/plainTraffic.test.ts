import { COLLECT_MAX_MSL_M, toSightings } from '@common/ceilingMath.ts'
import type { Bounds } from '@common/geoMath.ts'
import { describe, expect, it } from 'vitest'
import { UpstreamError } from '../providers/errors.ts'
import { createAdsbLolProvider } from '../providers/adsblol/index.ts'
import { fetchPlainLowSightings, plainLowSightings } from './plainTraffic.ts'

const BAY_AREA: Bounds = [
  [-123.2, 36.9],
  [-121.4, 38.4],
]

const recorded = {
  now: 1_793_100_404_002,
  ac: [
    { hex: 'a36659', lat: 37.7, lon: -122.2, alt_baro: 1000, seen_pos: 0 },
    { hex: 'a3665a', lat: 37.7, lon: -122.2, alt_baro: 3000, seen_pos: 0 },
    { hex: 'a36662', lat: 37.7, lon: -122.2, alt_baro: -28, seen_pos: 0 },
    { hex: 'a36661', lat: BAY_AREA[0][1], lon: BAY_AREA[0][0], alt_baro: 500, seen_pos: 0 },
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

describe('plainLowSightings', () => {
  it('keeps the same sightings as getLowTraffic + toSightings on a recorded snapshot', async () => {
    const provider = createAdsbLolProvider({ fetch: () => Promise.resolve(Response.json(recorded)) })
    const low = await provider.getLowTraffic(BAY_AREA, COLLECT_MAX_MSL_M)
    const observedAt = 1_700_000_000_000

    expect(plainLowSightings(recorded.ac, BAY_AREA, observedAt)).toEqual(toSightings(low, BAY_AREA, observedAt))
  })

  it('skips a malformed item inside a valid ac array without throwing', async () => {
    const body = {
      now: recorded.now,
      ac: [...recorded.ac, { hex: 'a36670', lat: 'bad', lon: -122.2, alt_baro: 400 }],
    }
    const result = await fetchPlainLowSightings(BAY_AREA, 1_700_000_000_000, () => Promise.resolve(Response.json(body)))
    expect(result.sightings.map((s) => s.icao24)).toEqual(['a36659', 'a3665a', 'a36662', 'a36661'])
  })

  it('throws UpstreamError when the body shape is wrong', async () => {
    await expect(
      fetchPlainLowSightings(BAY_AREA, 1, () => Promise.resolve(Response.json({ hello: 'world' }))),
    ).rejects.toBeInstanceOf(UpstreamError)
  })
})

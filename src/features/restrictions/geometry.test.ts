import type { LngLat } from '@common/geo.ts'
import { describe, expect, it } from 'vitest'
import { circleRing } from './geometry.ts'

const ORACLE_PARK: LngLat = [-122.3897, 37.7784]

// Haversine, independent of the flat-Earth step inside circleRing.
function distanceM([lng1, lat1]: LngLat, [lng2, lat2]: LngLat): number {
  const rad = Math.PI / 180
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.sqrt(a))
}

describe('circleRing', () => {
  it('is a closed ring with every vertex at the radius, within 0.5 %', () => {
    const ring = circleRing(ORACLE_PARK, 5556)

    expect(ring).toHaveLength(65)
    expect(ring.at(-1)).toEqual(ring[0])
    for (const vertex of ring) expect(Math.abs(distanceM(ORACLE_PARK, vertex) - 5556)).toBeLessThan(28)
  })
})

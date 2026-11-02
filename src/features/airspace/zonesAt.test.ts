import type { AirspaceZone } from '@common/airspace.ts'
import type { LngLat } from '@common/geo.ts'
import { feetToMetres } from '@common/units.ts'
import { describe, expect, it } from 'vitest'
import { isInPolygon, zonesAt, zonesOver } from './zonesAt.ts'

const square: LngLat[] = [
  [-122.4, 37.6],
  [-122.2, 37.6],
  [-122.2, 37.8],
  [-122.4, 37.8],
  [-122.4, 37.6],
]
const hole: LngLat[] = [
  [-122.32, 37.68],
  [-122.28, 37.68],
  [-122.28, 37.72],
  [-122.32, 37.72],
  [-122.32, 37.68],
]
// SFO's Class B surface area, simplified from the FAA layer.
const sfoSurface: LngLat[] = [
  [-122.247, 37.565], [-122.257, 37.55], [-122.282, 37.561], [-122.372, 37.548], [-122.427, 37.603],
  [-122.426, 37.612], [-122.495, 37.641], [-122.496, 37.686], [-122.451, 37.719], [-122.401, 37.734],
  [-122.345, 37.734], [-122.279, 37.711], [-122.237, 37.673], [-122.235, 37.592], [-122.247, 37.565],
]

const SFO_AIRPORT: LngLat = [-122.375, 37.619]
const CENTRE: LngLat = [-122.25, 37.75]

function zone(overrides: Partial<AirspaceZone>): AirspaceZone {
  return {
    id: 'z',
    ident: 'TST',
    name: 'TEST',
    airspaceClass: 'D',
    floor: { altitudeM: 0, reference: 'SFC' },
    ceiling: { altitudeM: feetToMetres(2500), reference: 'MSL', inclusive: true },
    hours: 'continuous',
    polygon: [square],
    ...overrides,
  }
}

const at = (position: LngLat, feet: number | null, onGround = false) => ({
  position,
  altitudeM: feet === null ? null : feetToMetres(feet),
  onGround,
})

const ids = (zones: AirspaceZone[]) => zones.map((z) => z.id)

describe('isInPolygon', () => {
  it('is true inside the outline and false outside it or inside a hole', () => {
    expect(isInPolygon(CENTRE, [square])).toBe(true)
    expect(isInPolygon([-122.1, 37.7], [square])).toBe(false)
    expect(isInPolygon([-122.3, 37.7], [square, hole])).toBe(false)
  })

  it('handles the concave real shape of the SFO surface area', () => {
    expect(isInPolygon(SFO_AIRPORT, [sfoSurface])).toBe(true)
    // Oakland, across the bay: inside the shape's bounding box but outside the shape.
    expect(isInPolygon([-122.22, 37.72], [sfoSurface])).toBe(false)
  })
})

describe('zonesOver', () => {
  it('lists every zone over a point from the ground up, whatever its altitude', () => {
    const shelf = zone({ id: 'b-3000', airspaceClass: 'B', floor: { altitudeM: feetToMetres(3000), reference: 'MSL' } })
    const surfaceD = zone({ id: 'd-surface', airspaceClass: 'D' })
    const surfaceB = zone({ id: 'b-surface', airspaceClass: 'B' })
    const elsewhere = zone({ id: 'far', polygon: [hole.map(([lng, lat]) => [lng + 1, lat] as LngLat)] })

    expect(ids(zonesOver([shelf, surfaceD, elsewhere, surfaceB], CENTRE))).toEqual(['b-surface', 'd-surface', 'b-3000'])
  })
})

describe('zonesAt', () => {
  const sfoB = zone({
    id: 'sfo-b',
    airspaceClass: 'B',
    ceiling: { altitudeM: feetToMetres(10_000), reference: 'MSL', inclusive: true },
    polygon: [sfoSurface],
  })

  it('puts an aircraft over SFO at 5,000 ft inside Class B, but not at 11,000 ft', () => {
    expect(ids(zonesAt([sfoB], at(SFO_AIRPORT, 5000)))).toEqual(['sfo-b'])
    expect(zonesAt([sfoB], at(SFO_AIRPORT, 11_000))).toEqual([])
  })

  it('includes a "to and including" ceiling but excludes a "to but not including" one', () => {
    const ti = zone({ id: 'ti', ceiling: { altitudeM: feetToMetres(1500), reference: 'MSL', inclusive: true } })
    const tni = zone({ id: 'tni', ceiling: { altitudeM: feetToMetres(1500), reference: 'MSL', inclusive: false } })

    expect(ids(zonesAt([ti, tni], at(CENTRE, 1500)))).toEqual(['ti'])
    expect(ids(zonesAt([ti, tni], at(CENTRE, 1499)))).toEqual(['ti', 'tni'])
  })

  it('starts a shelf at its MSL floor', () => {
    const shelf = zone({ id: 'shelf', floor: { altitudeM: feetToMetres(1500), reference: 'MSL' } })

    expect(zonesAt([shelf], at(CENTRE, 1000))).toEqual([])
    expect(ids(zonesAt([shelf], at(CENTRE, 1500)))).toEqual(['shelf'])
  })

  it('puts an aircraft on the ground only in zones that start at the surface', () => {
    const surface = zone({ id: 'surface' })
    const shelf = zone({ id: 'shelf', floor: { altitudeM: feetToMetres(1500), reference: 'MSL' } })

    expect(ids(zonesAt([surface, shelf], at(CENTRE, null, true)))).toEqual(['surface'])
  })

  it('says nothing for an airborne aircraft without an altitude', () => {
    expect(zonesAt([zone({})], at(CENTRE, null))).toEqual([])
  })

  it('lists Class B before C before D', () => {
    const d = zone({ id: 'd', airspaceClass: 'D' })
    const b = zone({ id: 'b', airspaceClass: 'B' })
    const c = zone({ id: 'c', airspaceClass: 'C' })

    expect(ids(zonesAt([d, b, c], at(CENTRE, 1000)))).toEqual(['b', 'c', 'd'])
  })
})

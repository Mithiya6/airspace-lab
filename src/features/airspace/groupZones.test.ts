import type { AirspaceZone } from '@common/airspace.ts'
import type { Bounds, LngLat } from '@common/geo.ts'
import { feetToMetres } from '@common/units.ts'
import { describe, expect, it } from 'vitest'
import { groupZonesInView } from './groupZones.ts'

function box([lng, lat]: LngLat, size = 0.05): LngLat[] {
  return [
    [lng, lat],
    [lng + size, lat],
    [lng + size, lat + size],
    [lng, lat + size],
    [lng, lat],
  ]
}

function zone(id: string, ident: string, airspaceClass: AirspaceZone['airspaceClass'], corner: LngLat, floorFeet = 0): AirspaceZone {
  return {
    id,
    ident,
    name: `${ident} CLASS ${airspaceClass}`,
    airspaceClass,
    floor: floorFeet === 0 ? { altitudeM: 0, reference: 'SFC' } : { altitudeM: feetToMetres(floorFeet), reference: 'MSL' },
    ceiling: { altitudeM: feetToMetres(10_000), reference: 'MSL', inclusive: true },
    hours: 'continuous',
    polygon: [box(corner)],
  }
}

const sfoShelf = zone('sfo-3000', 'SFO', 'B', [-122.3, 37.5], 3000)
const sfoCore = zone('sfo-core', 'SFO', 'B', [-122.4, 37.6])
const hayward = zone('hwd', 'HWD', 'D', [-122.1, 37.65])
const napa = zone('apc', 'APC', 'D', [-122.3, 38.2])
const oakland = zone('oak', 'OAK', 'C', [-122.25, 37.7])

const BAY: Bounds = [
  [-122.6, 37.4],
  [-121.9, 37.9],
]

describe('groupZonesInView', () => {
  it('groups an airport’s shelves into one row and opens the lowest one', () => {
    const [sfo] = groupZonesInView([sfoShelf, sfoCore], null)

    expect(sfo?.zones.map((z) => z.id)).toEqual(['sfo-core', 'sfo-3000'])
    expect(sfo?.primary.id).toBe('sfo-core')
  })

  it('leaves out zones whose box does not reach the view', () => {
    const idents = groupZonesInView([sfoCore, hayward, napa], BAY).map((g) => g.ident)
    expect(idents).toEqual(['SFO', 'HWD'])
  })

  it('keeps a zone that only partly reaches into the view', () => {
    const edge = zone('edge', 'EDG', 'D', [-121.92, 37.85], 0)
    expect(groupZonesInView([edge], BAY).map((g) => g.ident)).toEqual(['EDG'])
  })

  it('lists Class B first, then C, then D, then by identifier', () => {
    const idents = groupZonesInView([napa, hayward, oakland, sfoCore], null).map((g) => g.ident)
    expect(idents).toEqual(['SFO', 'OAK', 'APC', 'HWD'])
  })
})

import { describe, expect, it } from 'vitest'
import { type RawFeature, toZoneList, toZones } from './normalise.ts'

const ring: [number, number][] = [
  [-122.4, 37.6],
  [-122.3, 37.6],
  [-122.3, 37.7],
  [-122.4, 37.6],
]

function feature(properties: Partial<RawFeature['properties']> = {}, geometry?: RawFeature['geometry']): RawFeature {
  return {
    geometry: geometry ?? { type: 'Polygon', coordinates: [ring] },
    properties: {
      GLOBAL_ID: 'ABC',
      IDENT: 'SFO',
      NAME: 'SAN FRANCISCO CLASS B',
      CLASS: 'B',
      UPPER_DESC: 'TI',
      UPPER_VAL: 10000,
      UPPER_UOM: 'FT',
      UPPER_CODE: 'MSL',
      LOWER_VAL: 0,
      LOWER_UOM: 'FT',
      LOWER_CODE: 'SFC',
      WKHR_CODE: 'H24',
      ...properties,
    },
  }
}

describe('toZones', () => {
  it('maps a Class B surface area to metres, a surface floor and continuous hours', () => {
    const [zone] = toZones(feature())

    expect(zone).toMatchObject({
      id: 'ABC',
      ident: 'SFO',
      airspaceClass: 'B',
      floor: { altitudeM: 0, reference: 'SFC' },
      ceiling: { reference: 'MSL', inclusive: true },
      hours: 'continuous',
    })
    expect(zone?.ceiling.altitudeM).toBeCloseTo(3048)
  })

  it('reads an MSL floor, a "to but not including" ceiling and part-time hours', () => {
    const [zone] = toZones(feature({ LOWER_VAL: 1500, LOWER_CODE: 'MSL', UPPER_DESC: 'TNI', WKHR_CODE: 'NOTAM' }))

    expect(zone?.floor.reference).toBe('MSL')
    expect(zone?.floor.altitudeM).toBeCloseTo(457.2)
    expect(zone?.ceiling.inclusive).toBe(false)
    expect(zone?.hours).toBe('part-time')
  })

  it('splits a MultiPolygon into one zone per polygon', () => {
    const zones = toZones(feature({}, { type: 'MultiPolygon', coordinates: [[ring], [ring]] }))

    expect(zones.map((z) => z.id)).toEqual(['ABC-0', 'ABC-1'])
  })

  it.each([
    ['Class E', { CLASS: 'E' }],
    ['a flight-level ceiling', { UPPER_CODE: 'STD' }],
    ['metres instead of feet', { UPPER_UOM: 'M' }],
    ['a missing ceiling', { UPPER_VAL: null }],
  ])('skips %s', (_label, properties) => {
    expect(toZones(feature(properties))).toEqual([])
  })

  it('skips a zone whose ring is not closed', () => {
    const open = feature({}, { type: 'Polygon', coordinates: [[[-122.4, 37.6], [-122.3, 37.6], [-122.3, 37.7], [-122.2, 37.7]]] })
    expect(toZones(open)).toEqual([])
  })
})

describe('toZoneList', () => {
  it('keeps the valid zones and drops malformed items', () => {
    expect(toZoneList([feature(), { hello: 'world' }, null])).toHaveLength(1)
  })
})

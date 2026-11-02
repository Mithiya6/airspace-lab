import { describe, expect, it } from 'vitest'
import { AirspaceSnapshot, AirspaceZone } from './airspace.ts'

const square = [
  [-122.4, 37.6],
  [-122.3, 37.6],
  [-122.3, 37.7],
  [-122.4, 37.7],
  [-122.4, 37.6],
]

const validZone = {
  id: 'sfo-b-1',
  ident: 'SFO',
  name: 'SAN FRANCISCO CLASS B',
  airspaceClass: 'B',
  floor: { altitudeM: 0, reference: 'SFC' },
  ceiling: { altitudeM: 3048, reference: 'MSL', inclusive: true },
  hours: 'continuous',
  polygon: [square],
}

describe('AirspaceZone', () => {
  it('accepts a valid zone', () => {
    expect(AirspaceZone.safeParse(validZone).success).toBe(true)
  })

  it('rejects classes other than B, C and D', () => {
    expect(AirspaceZone.safeParse({ ...validZone, airspaceClass: 'E' }).success).toBe(false)
  })

  it('rejects a ring that is not closed', () => {
    expect(AirspaceZone.safeParse({ ...validZone, polygon: [square.slice(0, -1).concat([[-122.35, 37.65]])] }).success).toBe(
      false,
    )
  })

  it('rejects a ceiling at or below a floor with the same reference', () => {
    const zone = { ...validZone, floor: { altitudeM: 914, reference: 'MSL' }, ceiling: { ...validZone.ceiling, altitudeM: 914 } }
    expect(AirspaceZone.safeParse(zone).success).toBe(false)
  })
})

describe('AirspaceSnapshot', () => {
  it('accepts a snapshot without effective dates', () => {
    expect(AirspaceSnapshot.safeParse({ source: 'fixture', effective: null, zones: [validZone] }).success).toBe(true)
  })
})

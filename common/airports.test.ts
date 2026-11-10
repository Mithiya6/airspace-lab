import { describe, expect, it } from 'vitest'
import { Airport, AirportSnapshot } from './airports.ts'

const sfo = {
  id: 'SFO',
  ident: 'SFO',
  icao: 'KSFO',
  name: 'San Francisco International Airport',
  kind: 'airport',
  privateUse: false,
  military: false,
  operational: true,
  position: [-122.375, 37.619],
  elevationM: 4,
  city: 'San Francisco',
}

describe('Airport', () => {
  it('accepts a valid airport', () => {
    expect(Airport.safeParse(sfo).success).toBe(true)
  })

  it('accepts a heliport with no ICAO id and no city', () => {
    expect(Airport.safeParse({ ...sfo, ident: '7CL4', icao: null, kind: 'heliport', privateUse: true, city: null }).success).toBe(
      true,
    )
  })

  it('records whether the airfield is operational', () => {
    expect(Airport.safeParse({ ...sfo, operational: false }).success).toBe(true)
    expect(Airport.safeParse({ ...sfo, operational: undefined }).success).toBe(false)
  })

  it('rejects an unknown kind', () => {
    expect(Airport.safeParse({ ...sfo, kind: 'balloon' }).success).toBe(false)
  })

  it('rejects an ICAO id that is not four characters', () => {
    expect(Airport.safeParse({ ...sfo, icao: 'SFO' }).success).toBe(false)
  })
})

describe('AirportSnapshot', () => {
  it('accepts a snapshot', () => {
    expect(AirportSnapshot.safeParse({ airports: [sfo], fetchedAt: '2026-11-10T12:00:00Z' }).success).toBe(true)
  })
})

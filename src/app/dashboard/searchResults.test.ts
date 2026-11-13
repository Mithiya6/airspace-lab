import type { Aircraft } from '@common/aircraft.ts'
import type { Airport } from '@common/airports.ts'
import { describe, expect, it } from 'vitest'
import { searchResults } from './searchResults.ts'

const aircraftBase: Aircraft = {
  icao24: 'a00000',
  callsign: 'A0',
  onGround: false,
  position: [-122.2, 37.6],
  registration: 'N100AA',
  altitudeM: 300,
  typeCode: 'B738',
  groundSpeedMps: 60,
  trackDeg: 90,
  verticalRateMps: 0,
}

const airportBase: Airport = {
  id: 'BAA',
  ident: 'BAA',
  icao: null,
  name: 'Bay Field',
  kind: 'airport',
  privateUse: false,
  military: false,
  operational: true,
  position: [-122.2, 37.6],
  elevationM: 3,
  city: 'BAY',
}

function aircraft(index: number, callsign: string): Aircraft {
  return { ...aircraftBase, icao24: `a0000${index.toString(16)}`, callsign }
}

function airport(ident: string, overrides: Partial<Airport> = {}): Airport {
  return { ...airportBase, id: ident, ident, name: `${ident} field`, ...overrides }
}

describe('searchResults', () => {
  const manyAircraft = Array.from({ length: 10 }, (_, index) => aircraft(index, `A${index}`))
  const bayAirports = ['BAA', 'CAA', 'DAA', 'EAA', 'FAA'].map((ident) => airport(ident))

  it('keeps three aircraft and three airports when a short query matches both', () => {
    const results = searchResults(manyAircraft, bayAirports, 'a')

    expect(results.map((result) => result.kind)).toEqual([
      'aircraft',
      'aircraft',
      'aircraft',
      'airport',
      'airport',
      'airport',
    ])
    expect(results.flatMap((result) => (result.kind === 'aircraft' ? [result.aircraft.callsign] : []))).toEqual([
      'A0',
      'A1',
      'A2',
    ])
    expect(results.flatMap((result) => (result.kind === 'airport' ? [result.airport.ident] : []))).toEqual([
      'BAA',
      'CAA',
      'DAA',
    ])
  })

  it('puts an exact ident or ICAO match ahead of aircraft', () => {
    const sfo = airport('SFO', { icao: 'KSFO', name: 'San Francisco Intl' })
    const fleet = Array.from({ length: 8 }, (_, index) => aircraft(index, `KSFO${index}`))

    expect(searchResults(fleet, [sfo, airport('OAK', { icao: 'KOAK' })], 'ksfo')[0]).toMatchObject({
      kind: 'airport',
      airport: { ident: 'SFO' },
    })
    expect(searchResults(fleet, [sfo], 'sfo')[0]).toMatchObject({
      kind: 'airport',
      airport: { ident: 'SFO' },
    })
  })

  it('keeps every picked aircraft ahead of airports', () => {
    const fleet = Array.from({ length: 5 }, (_, index) => aircraft(index, `A${index}`))
    const results = searchResults(fleet, [airport('BAA')], 'a')

    expect(results.map((result) => result.kind)).toEqual([
      'aircraft',
      'aircraft',
      'aircraft',
      'aircraft',
      'aircraft',
      'airport',
    ])
  })

  it('fills all six slots with airports when no aircraft match', () => {
    const fields = ['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'H7', 'H8'].map((ident) =>
      airport(ident, { name: 'Zzz heliport', kind: 'heliport' }),
    )
    const results = searchResults([aircraft(1, 'UAL100')], fields, 'zzz')

    expect(results).toHaveLength(6)
    expect(results.every((result) => result.kind === 'airport')).toBe(true)
    expect(results.flatMap((result) => (result.kind === 'airport' ? [result.airport.ident] : []))).toEqual([
      'H1',
      'H2',
      'H3',
      'H4',
      'H5',
      'H6',
    ])
  })
})

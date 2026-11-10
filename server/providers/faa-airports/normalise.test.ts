import { describe, expect, it } from 'vitest'
import { type RawAirport, toAirport, toAirportList } from './normalise.ts'

function feature(properties: Partial<RawAirport['properties']> = {}): RawAirport {
  return {
    geometry: { type: 'Point', coordinates: [-122.37543, 37.61881] },
    properties: {
      IDENT: 'SFO',
      ICAO_ID: 'KSFO',
      NAME: 'San Francisco Intl',
      TYPE_CODE: 'AD',
      PRIVATEUSE: 0,
      OPERSTATUS: 'OPERATIONAL',
      MIL_CODE: 'CIVIL',
      ELEVATION: 13.1,
      SERVCITY: 'SAN FRANCISCO',
      ...properties,
    },
  }
}

describe('toAirport', () => {
  it('converts the elevation from feet and keeps a public airport', () => {
    const airport = toAirport(feature())

    expect(airport).toMatchObject({
      ident: 'SFO',
      icao: 'KSFO',
      kind: 'airport',
      privateUse: false,
      military: false,
      city: 'SAN FRANCISCO',
    })
    expect(airport?.elevationM).toBeCloseTo(3.993, 3)
  })

  it('turns an empty ICAO id into null', () => {
    expect(toAirport(feature({ IDENT: '9CL9', ICAO_ID: null }))?.icao).toBeNull()
    expect(toAirport(feature({ ICAO_ID: '' }))?.icao).toBeNull()
  })

  it('marks PRIVATEUSE 1 as private use', () => {
    expect(toAirport(feature({ PRIVATEUSE: 1 }))?.privateUse).toBe(true)
  })

  it('maps a heliport and a military field', () => {
    expect(toAirport(feature({ TYPE_CODE: 'HP' }))?.kind).toBe('heliport')
    expect(toAirport(feature({ TYPE_CODE: 'SP' }))?.kind).toBe('seaplane')
    expect(toAirport(feature({ MIL_CODE: 'MIL' }))?.military).toBe(true)
  })

  it('is operational only when the FAA says OPERATIONAL', () => {
    expect(toAirport(feature({ OPERSTATUS: 'OPERATIONAL' }))?.operational).toBe(true)
    expect(toAirport(feature({ OPERSTATUS: 'INDEFINITE' }))?.operational).toBe(false)
  })

  it('drops a feature with an unknown type or no elevation', () => {
    expect(toAirport(feature({ TYPE_CODE: 'ZZ' }))).toBeNull()
    expect(toAirport(feature({ ELEVATION: null }))).toBeNull()
  })
})

describe('toAirportList', () => {
  it('keeps the valid features and drops the rest', () => {
    const airports = toAirportList([feature(), { geometry: null }, feature({ IDENT: 'OAK', ICAO_ID: 'KOAK' })])

    expect(airports.map((airport) => airport.ident)).toEqual(['SFO', 'OAK'])
  })
})

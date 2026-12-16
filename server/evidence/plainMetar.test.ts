import { nearestAltimeter } from '@common/altitude.ts'
import type { Bounds, LngLat } from '@common/geoMath.ts'
import { describe, expect, it } from 'vitest'
import { UpstreamError } from '../providers/errors.ts'
import { toMetarList } from '../providers/aviationweather/normalise.ts'
import { plainSamples } from './plainMetar.ts'

const bounds: Bounds = [
  [-123.2, 36.9],
  [-121.4, 38.4],
]
const centre: LngLat = [(bounds[0][0] + bounds[1][0]) / 2, (bounds[0][1] + bounds[1][1]) / 2]
const now = 1_794_466_560_000

const ksfo = {
  icaoId: 'KSFO',
  obsTime: 1_794_466_560,
  rawOb: 'METAR KSFO 120656Z 00000KT 10SM CLR 15/11 A2992 RMK AO2 SLP131 T01500106',
  lat: 37.6196,
  lon: -122.3656,
  wdir: 0,
  wspd: 0,
  visib: '10+',
  altim: 1013.3,
  temp: 15,
  dewp: 10.6,
  clouds: [],
  fltCat: 'VFR',
}

const koak = {
  ...ksfo,
  icaoId: 'KOAK',
  lat: 37.7213,
  lon: -122.2207,
  altim: 1014.0,
  rawOb: 'METAR KOAK',
}

const older = {
  ...ksfo,
  icaoId: 'KSJC',
  lat: 37.3626,
  lon: -121.929,
  obsTime: 1_794_466_560 - 2 * 60 * 60,
  altim: 1015.0,
  rawOb: 'METAR KSJC',
}

const recorded = [
  ksfo,
  koak,
  older,
  { icaoId: 'NO' },
  { icaoId: 'KXXX', lat: 'bad', lon: -122, altim: 1013, obsTime: 1_794_466_560 },
  null,
]

describe('plainSamples', () => {
  it('picks the same nearest reading as toMetarList + nearestAltimeter', () => {
    const plain = plainSamples(recorded)
    const full = toMetarList(recorded)

    expect(nearestAltimeter(centre, plain, now)).toEqual(nearestAltimeter(centre, full, now))
    expect(nearestAltimeter(centre, plain, now)?.icao).toBe('KSFO')
  })

  it('skips malformed items and does not throw', () => {
    expect(() => plainSamples(recorded)).not.toThrow()
    expect(plainSamples(recorded).map((s) => s.icao)).toEqual(['KSFO', 'KOAK', 'KSJC'])
  })

  it('throws when the body is not an array', () => {
    expect(() => plainSamples({ hello: 'world' })).toThrow(UpstreamError)
  })
})

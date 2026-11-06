import { describe, expect, it } from 'vitest'
import { RestrictionSnapshot, Restriction } from './restrictions.ts'
import { feetToMetres } from './units.ts'

const square = [
  [-122.6, 37.5],
  [-122.5, 37.5],
  [-122.5, 37.6],
  [-122.6, 37.6],
  [-122.6, 37.5],
]

// Oracle Park as published in the FAA Stadiums layer (37-46-42.23N 122-23-22.89W), with FDC NOTAM 4/3621:
// 3 NM, up to and including 3,000 ft AGL, around covered events.
const stadium = {
  id: 'stadium-106',
  kind: 'stadium',
  name: 'Oracle Park',
  floor: { reference: 'SFC' },
  ceiling: { reference: 'AGL', altitudeM: feetToMetres(3000), inclusive: true },
  schedule: { type: 'event' },
  geometry: { type: 'circle', center: [-122.389692, 37.778397], radiusM: 5556 },
}

// W-285B from the FAA Special Use Airspace layer: surface to FL190, times of use as published.
const warningArea = {
  id: 'sua-730',
  kind: 'sua',
  suaType: 'W',
  name: 'W-285B',
  floor: { reference: 'SFC' },
  ceiling: { reference: 'STD', altitudeM: feetToMetres(19_000), inclusive: true },
  schedule: { type: 'part-time', text: '0630 - 2100, MON - FRI, OTHER TIMES BY NOTAM' },
  geometry: { type: 'polygon', polygon: [square] },
}

// TFR 4/3635 (Disneyland): HEI 0 to 3,000 ft, so surface to 3,000 ft AGL, with no published dates.
const tfr = {
  id: 'tfr-4/3635',
  kind: 'tfr',
  notamId: '4/3635',
  name: 'DISNEYLAND THEME PARK, ANAHEIM',
  floor: { reference: 'SFC' },
  ceiling: { reference: 'AGL', altitudeM: feetToMetres(3000), inclusive: true },
  schedule: { type: 'window', periods: [{ from: null, to: null, daily: null }] },
  geometry: { type: 'polygon', polygon: [square] },
}

describe('Restriction', () => {
  it.each([
    ['a stadium circle', stadium],
    ['a warning area up to a flight level', warningArea],
    ['a TFR with AGL limits', tfr],
  ])('accepts %s', (_, restriction) => {
    expect(Restriction.safeParse(restriction).success).toBe(true)
  })

  it('narrows by kind, so only a TFR has a NOTAM number', () => {
    const parsed = Restriction.parse(tfr)
    expect(parsed.kind === 'tfr' && parsed.notamId).toBe('4/3635')
  })

  it('rejects a height on a surface floor instead of dropping it', () => {
    expect(Restriction.safeParse({ ...stadium, floor: { reference: 'SFC', altitudeM: 100 } }).success).toBe(false)
  })

  it('rejects a ceiling at the surface', () => {
    expect(Restriction.safeParse({ ...stadium, ceiling: { reference: 'SFC', altitudeM: 100, inclusive: true } }).success).toBe(
      false,
    )
  })

  it('rejects a ceiling at or below a floor with the same reference', () => {
    const floor = { reference: 'AGL', altitudeM: feetToMetres(3000) }
    expect(Restriction.safeParse({ ...stadium, floor }).success).toBe(false)
  })

  it('does not compare limits with different references, which need ground height or pressure first', () => {
    // Real TFR 6/2547 (Beale AFB): 4,100 ft MSL up to FL180.
    const floor = { reference: 'MSL', altitudeM: feetToMetres(4100) }
    const ceiling = { reference: 'STD', altitudeM: feetToMetres(18_000), inclusive: true }
    expect(Restriction.safeParse({ ...tfr, floor, ceiling }).success).toBe(true)
  })

  it('accepts no upper limit', () => {
    expect(Restriction.safeParse({ ...warningArea, ceiling: null }).success).toBe(true)
  })

  it('rejects a period that ends before it starts', () => {
    const periods = [{ from: '2027-03-14T18:00:00Z', to: '2026-11-01T18:00:00Z', daily: null }]
    expect(Restriction.safeParse({ ...tfr, schedule: { type: 'window', periods } }).success).toBe(false)
  })

  it('accepts daily hours that cross midnight, and rejects a malformed time', () => {
    // Real TFR 6/4198 (Pagosa Springs): 14:00–23:59 UTC each day, 1–7 Nov 2026.
    const period = { from: '2026-11-01T14:00:00Z', to: '2026-11-07T23:59:00Z', daily: { start: '14:00', end: '23:59' } }
    const window = (daily: unknown) => ({ ...tfr, schedule: { type: 'window', periods: [{ ...period, daily }] } })

    expect(Restriction.safeParse(window(period.daily)).success).toBe(true)
    expect(Restriction.safeParse(window({ start: '22:00', end: '02:00' })).success).toBe(true)
    expect(Restriction.safeParse(window({ start: '24:00', end: '02:00' })).success).toBe(false)
  })

  it('needs at least one period in a window', () => {
    expect(Restriction.safeParse({ ...tfr, schedule: { type: 'window', periods: [] } }).success).toBe(false)
  })

  it('rejects special-use airspace without its type, and a malformed NOTAM number', () => {
    expect(Restriction.safeParse({ ...warningArea, suaType: undefined }).success).toBe(false)
    expect(Restriction.safeParse({ ...tfr, notamId: '6/5945-1-FDC-F' }).success).toBe(false)
  })
})

describe('RestrictionSnapshot', () => {
  it('accepts an empty list, which the TFR feed often returns for the Bay Area', () => {
    expect(RestrictionSnapshot.safeParse({ source: 'faa-tfr', restrictions: [] }).success).toBe(true)
  })

  it('accepts a mixed list', () => {
    expect(RestrictionSnapshot.safeParse({ source: 'faa', restrictions: [stadium, warningArea] }).success).toBe(true)
  })
})

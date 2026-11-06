import type { AirspaceZone } from '@common/airspace.ts'
import { describe, expect, it } from 'vitest'
import { airspaceReason, formatCeiling, formatHours, formatLimit, zoneLabel, zoneName } from './format.ts'

const hayward: AirspaceZone = {
  id: 'hwd-d',
  ident: 'HWD',
  name: 'HAYWARD CLASS D',
  airspaceClass: 'D',
  floor: { altitudeM: 0, reference: 'SFC' },
  ceiling: { altitudeM: 457.2, reference: 'MSL', inclusive: false },
  hours: 'part-time',
  polygon: [
    [
      [-122.19, 37.64],
      [-122.05, 37.64],
      [-122.05, 37.72],
      [-122.19, 37.64],
    ],
  ],
}

describe('airspace formatting', () => {
  it('names a zone the way charts do', () => {
    expect(zoneLabel(hayward)).toBe('HWD Class D')
    expect(zoneName(hayward)).toBe('Hayward Class D')
  })

  it('shows limits in feet above sea level, or Surface', () => {
    expect(formatLimit(hayward.floor)).toBe('Surface')
    expect(formatLimit({ altitudeM: 3048, reference: 'MSL' })).toBe('10,000 ft MSL')
  })

  it('says "Below" for a ceiling that stops just under its value', () => {
    expect(formatCeiling(hayward.ceiling)).toBe('Below 1,500 ft MSL')
    expect(formatCeiling({ ...hayward.ceiling, inclusive: true })).toBe('1,500 ft MSL')
  })

  it('gives a short list reason, counting any overlapping zones', () => {
    expect(airspaceReason([])).toBeNull()
    expect(airspaceReason([hayward])).toBe('in HWD Class D')
    expect(airspaceReason([hayward, hayward])).toBe('in HWD Class D +1')
  })

  it('explains part-time hours', () => {
    expect(formatHours('part-time')).toBe('Part-time (hours not in this data)')
    expect(formatHours('continuous')).toBe('Continuous')
  })
})

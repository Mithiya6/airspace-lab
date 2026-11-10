import { describe, expect, it } from 'vitest'
import {
  feetPerMinuteToMps,
  feetToMetres,
  knotsToMps,
  metresToFeet,
  hectopascalsToPa,
  inchesHgToPa,
  metresToNauticalMiles,
  metresToStatuteMiles,
  mpsToFeetPerMinute,
  mpsToKnots,
  nauticalMilesToMetres,
  paToHectopascals,
  paToInchesHg,
  statuteMilesToMetres,
} from './units.ts'

describe('units', () => {
  it('converts feet and metres', () => {
    expect(feetToMetres(1000)).toBeCloseTo(304.8)
    expect(metresToFeet(304.8)).toBeCloseTo(1000)
  })

  it('converts knots and metres per second', () => {
    expect(knotsToMps(100)).toBeCloseTo(51.444, 3)
    expect(mpsToKnots(knotsToMps(250))).toBeCloseTo(250)
  })

  it('converts feet per minute and metres per second', () => {
    expect(feetPerMinuteToMps(-576)).toBeCloseTo(-2.926, 3)
    expect(mpsToFeetPerMinute(feetPerMinuteToMps(1500))).toBeCloseTo(1500)
  })

  it('converts metres and nautical miles', () => {
    expect(metresToNauticalMiles(1852)).toBe(1)
    expect(nauticalMilesToMetres(3)).toBe(5556)
  })

  it('converts statute miles and metres', () => {
    expect(statuteMilesToMetres(10)).toBeCloseTo(16093.4, 1)
    expect(metresToStatuteMiles(statuteMilesToMetres(10))).toBeCloseTo(10)
  })

  it('converts hectopascals and pascals', () => {
    expect(hectopascalsToPa(1013.25)).toBe(101325)
    expect(paToHectopascals(101325)).toBe(1013.25)
  })

  it('converts inches of mercury and pascals', () => {
    expect(paToInchesHg(101325)).toBeCloseTo(29.921, 3)
    expect(inchesHgToPa(paToInchesHg(101325))).toBeCloseTo(101325)
  })
})

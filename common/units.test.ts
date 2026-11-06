import { describe, expect, it } from 'vitest'
import {
  feetPerMinuteToMps,
  feetToMetres,
  knotsToMps,
  metresToFeet,
  metresToNauticalMiles,
  mpsToFeetPerMinute,
  mpsToKnots,
  nauticalMilesToMetres,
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
})

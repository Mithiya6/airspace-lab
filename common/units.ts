const METRES_PER_FOOT = 0.3048
const METRES_PER_NAUTICAL_MILE = 1852
const SECONDS_PER_HOUR = 3600
const SECONDS_PER_MINUTE = 60

export function feetToMetres(feet: number): number {
  return feet * METRES_PER_FOOT
}

export function metresToFeet(metres: number): number {
  return metres / METRES_PER_FOOT
}

export function knotsToMps(knots: number): number {
  return (knots * METRES_PER_NAUTICAL_MILE) / SECONDS_PER_HOUR
}

export function mpsToKnots(mps: number): number {
  return (mps * SECONDS_PER_HOUR) / METRES_PER_NAUTICAL_MILE
}

export function feetPerMinuteToMps(fpm: number): number {
  return feetToMetres(fpm) / SECONDS_PER_MINUTE
}

export function mpsToFeetPerMinute(mps: number): number {
  return metresToFeet(mps) * SECONDS_PER_MINUTE
}

export function metresToNauticalMiles(metres: number): number {
  return metres / METRES_PER_NAUTICAL_MILE
}

export function nauticalMilesToMetres(nauticalMiles: number): number {
  return nauticalMiles * METRES_PER_NAUTICAL_MILE
}

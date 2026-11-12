const METRES_PER_FOOT = 0.3048
const METRES_PER_NAUTICAL_MILE = 1852
const METRES_PER_STATUTE_MILE = 1609.344
const SECONDS_PER_HOUR = 3600
const SECONDS_PER_MINUTE = 60
const PASCALS_PER_HECTOPASCAL = 100
// NIST equivalent of one inch of mercury.
const PASCALS_PER_INCH_HG = 3386.389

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

export function statuteMilesToMetres(statuteMiles: number): number {
  return statuteMiles * METRES_PER_STATUTE_MILE
}

export function metresToStatuteMiles(metres: number): number {
  return metres / METRES_PER_STATUTE_MILE
}

export function hectopascalsToPa(hectopascals: number): number {
  return hectopascals * PASCALS_PER_HECTOPASCAL
}

export function paToHectopascals(pa: number): number {
  return pa / PASCALS_PER_HECTOPASCAL
}

export function inchesHgToPa(inchesHg: number): number {
  return inchesHg * PASCALS_PER_INCH_HG
}

export function paToInchesHg(pa: number): number {
  return pa / PASCALS_PER_INCH_HG
}

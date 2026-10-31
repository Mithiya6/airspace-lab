import type { Aircraft } from '@common/aircraft.ts'
import { metresToFeet, mpsToFeetPerMinute, mpsToKnots } from '@common/units.ts'

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const signedWhole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0, signDisplay: 'exceptZero' })

export function aircraftLabel(a: Aircraft): string {
  return a.callsign ?? a.registration ?? a.icao24
}

export function formatAltitude(a: Aircraft): string | null {
  if (a.onGround) return 'On ground'
  return a.altitudeM === null ? null : `${whole.format(metresToFeet(a.altitudeM))} ft`
}

export function formatGroundSpeed(a: Aircraft): string | null {
  return a.groundSpeedMps === null ? null : `${whole.format(mpsToKnots(a.groundSpeedMps))} kt`
}

export function formatTrack(a: Aircraft): string | null {
  return a.trackDeg === null ? null : `${whole.format(a.trackDeg)}°`
}

export function formatVerticalRate(a: Aircraft): string | null {
  return a.verticalRateMps === null ? null : `${signedWhole.format(mpsToFeetPerMinute(a.verticalRateMps))} ft/min`
}

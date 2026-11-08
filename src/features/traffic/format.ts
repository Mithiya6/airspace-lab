import type { Aircraft } from '@common/aircraft.ts'
import { metresToFeet, mpsToFeetPerMinute, mpsToKnots } from '@common/units.ts'

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const signedWhole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0, signDisplay: 'exceptZero' })

export function aircraftLabel(a: Aircraft): string {
  return a.callsign ?? a.registration ?? a.icao24
}

/** Uncorrected pressure altitude can read a few hundred feet low, so lower readings are not shown as a number. */
const NEAR_SEA_LEVEL_FT = 50

export function formatAltitude(a: Aircraft): string | null {
  if (a.onGround) return 'On ground'
  if (a.altitudeM === null) return null
  const ft = metresToFeet(a.altitudeM)
  return ft < NEAR_SEA_LEVEL_FT ? '~sea level' : `${whole.format(ft)} ft`
}

export function formatGroundSpeed(a: Aircraft): string | null {
  return a.groundSpeedMps === null ? null : `${whole.format(mpsToKnots(a.groundSpeedMps))} kt`
}

export function formatTrack(a: Aircraft): string | null {
  return a.trackDeg === null ? null : `${whole.format(a.trackDeg)}°`
}

// ATC data-block style: callsign, altitude in hundreds of feet, speed. "UPS948 007 141kt".
export function formatDataTag(a: Aircraft): string {
  if (a.onGround) return `${aircraftLabel(a)} GND`
  const alt = a.altitudeM === null ? '---' : String(Math.max(0, Math.round(metresToFeet(a.altitudeM) / 100))).padStart(3, '0')
  const speed = a.groundSpeedMps === null ? '' : ` ${Math.round(mpsToKnots(a.groundSpeedMps))}kt`
  return `${aircraftLabel(a)} ${alt}${speed}`
}

// The viewer's own clock, 24-hour with seconds, because the data moves every 10 s.
const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

export function formatClock(iso: string): string {
  return clock.format(new Date(iso))
}

/** "45 s", "3 min", "2 h": how old the data is, in the largest whole unit. */
export function formatAge(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  if (seconds < 60) return `${seconds} s`
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min`
  return `${Math.floor(seconds / 3600)} h`
}

export function formatVerticalRate(a: Aircraft): string | null {
  return a.verticalRateMps === null ? null : `${signedWhole.format(mpsToFeetPerMinute(a.verticalRateMps))} ft/min`
}

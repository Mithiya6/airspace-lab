import type { Aircraft } from '@common/aircraft.ts'
import { mslAltitudeM, type AltimeterReading } from '@common/altitude.ts'
import { feetToMetres } from '@common/units.ts'
import { MAP_HEX } from '../../map/palette.ts'

export type AltitudeBand = 'ground' | 'low' | 'mid' | 'high' | 'cruise'

export function byBand<T>(make: (band: AltitudeBand) => T): Record<AltitudeBand, T> {
  return { ground: make('ground'), low: make('low'), mid: make('mid'), high: make('high'), cruise: make('cruise') }
}

export const BAND_HEX: Record<AltitudeBand, string> = {
  low: MAP_HEX.altitudeLow,
  mid: MAP_HEX.altitudeMid,
  high: MAP_HEX.altitudeHigh,
  cruise: MAP_HEX.altitudeCruise,
  ground: MAP_HEX.altitudeGround,
}

export const ALTITUDE_BANDS: readonly { band: AltitudeBand; label: string }[] = [
  { band: 'low', label: 'Below 1,000 ft' },
  { band: 'mid', label: '1,000–5,000 ft' },
  { band: 'high', label: '5,000–18,000 ft' },
  { band: 'cruise', label: '18,000 ft and up' },
  { band: 'ground', label: 'On ground or unknown' },
]

const LOW_M = feetToMetres(1000)
const MID_M = feetToMetres(5000)
const HIGH_M = feetToMetres(18000)

export function altitudeBand(a: Aircraft): AltitudeBand {
  if (a.onGround || a.altitudeM === null) return 'ground'
  if (a.altitudeM < LOW_M) return 'low'
  if (a.altitudeM < MID_M) return 'mid'
  if (a.altitudeM < HIGH_M) return 'high'
  return 'cruise'
}

/** Watch-list height. Map colours stay on pressure altitude via `altitudeBand`. */
export function watchMslM(aircraft: Aircraft, reading: AltimeterReading | null): number | null {
  if (aircraft.onGround) return null
  return mslAltitudeM(aircraft.altitudeM, reading)
}

export function isBelowWatchMsl(aircraft: Aircraft, reading: AltimeterReading | null): boolean {
  const msl = watchMslM(aircraft, reading)
  return msl !== null && msl < LOW_M
}

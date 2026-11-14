import { distanceM, type LngLat } from './geoMath.ts'

export type AltimeterSample = {
  icao: string
  position: LngLat
  altimeterPa: number | null
  observedAt: string
}

export const STANDARD_PRESSURE_PA = 101_325

// Near sea level rule of thumb: about 27 ft (8.23 m) of altitude per hPa of QNH.
const METRES_PER_HPA = 8.23

export type AltimeterReading = {
  altimeterPa: number
  icao: string
}

export type NearestAltimeterOptions = {
  maxAgeMin?: number
  maxDistanceKm?: number
}

export function correctedAltitudeM(pressureAltitudeM: number, altimeterPa: number): number {
  return pressureAltitudeM + ((altimeterPa - STANDARD_PRESSURE_PA) / 100) * METRES_PER_HPA
}

/** Pressure altitude → QNH-corrected MSL when a reading exists; otherwise unchanged. */
export function mslAltitudeM(pressureAltitudeM: number | null, reading: AltimeterReading | null): number | null {
  if (pressureAltitudeM === null) return null
  if (reading === null) return pressureAltitudeM
  return correctedAltitudeM(pressureAltitudeM, reading.altimeterPa)
}

export function nearestAltimeter(
  point: LngLat,
  metars: readonly AltimeterSample[],
  now: number | Date,
  { maxAgeMin = 90, maxDistanceKm = 60 }: NearestAltimeterOptions = {},
): AltimeterReading | null {
  const nowMs = typeof now === 'number' ? now : now.getTime()
  const maxAgeMs = maxAgeMin * 60_000
  const maxDistanceM = maxDistanceKm * 1000

  let best: { reading: AltimeterReading; distanceM: number } | null = null

  for (const metar of metars) {
    if (metar.altimeterPa === null) continue
    const ageMs = nowMs - Date.parse(metar.observedAt)
    if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs > maxAgeMs) continue

    const distance = distanceM(point, metar.position)
    if (distance > maxDistanceM) continue
    if (best && distance >= best.distanceM) continue

    best = {
      reading: { altimeterPa: metar.altimeterPa, icao: metar.icao },
      distanceM: distance,
    }
  }

  return best?.reading ?? null
}

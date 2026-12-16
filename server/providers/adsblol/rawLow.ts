import { isInBounds, type Bounds } from '@common/geoMath.ts'
import { feetToMetres } from '@common/units.ts'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

// Cheap reject for the cron. toAircraftList runs zod, and most aircraft are above the collection limit.
export function isRawLowTraffic(item: unknown, bounds: Bounds, maxAltitudeM: number): boolean {
  if (!isRecord(item)) return false
  const altitudeFt = item.alt_baro
  if (typeof altitudeFt !== 'number' || !Number.isFinite(altitudeFt) || feetToMetres(altitudeFt) > maxAltitudeM) {
    return false
  }
  const lat = item.lat
  const lon = item.lon
  if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return false
  }
  return isInBounds([lon, lat], bounds)
}

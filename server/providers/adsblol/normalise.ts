import { Aircraft } from '@common/aircraft.ts'
import { type Bounds, isInBounds } from '@common/geo.ts'
import { feetPerMinuteToMps, feetToMetres, knotsToMps } from '@common/units.ts'
import { z } from 'zod'

const MAX_POSITION_AGE_S = 60

export const RawAircraft = z.object({
  hex: z.string().max(16),
  flight: z.string().max(16).nullish(),
  r: z.string().max(16).nullish(),
  t: z.string().max(16).nullish(),
  lat: z.number().nullish(),
  lon: z.number().nullish(),
  alt_baro: z.union([z.number(), z.string().max(16)]).nullish(),
  gs: z.number().nullish(),
  track: z.number().nullish(),
  true_heading: z.number().nullish(),
  baro_rate: z.number().nullish(),
  geom_rate: z.number().nullish(),
  seen_pos: z.number().nullish(),
})

export type RawAircraft = z.infer<typeof RawAircraft>

export const RawResponse = z.object({
  now: z.number(),
  ac: z.array(z.unknown()).max(20_000),
})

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

function textOrNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

function wrapDegrees(deg: number): number {
  if (deg >= 0 && deg < 360) return deg
  return ((deg % 360) + 360) % 360
}

export function toAircraft(raw: RawAircraft, bounds: Bounds): Aircraft | null {
  if (raw.lat == null || raw.lon == null) return null
  if (raw.seen_pos != null && raw.seen_pos > MAX_POSITION_AGE_S) return null

  const position: [number, number] = [raw.lon, raw.lat]
  if (!isInBounds(position, bounds)) return null

  const track = raw.track ?? raw.true_heading
  const verticalRateFpm = raw.baro_rate ?? raw.geom_rate

  const result = Aircraft.safeParse({
    icao24: raw.hex.toLowerCase(),
    callsign: textOrNull(raw.flight),
    onGround: raw.alt_baro === 'ground',
    position,
    registration: textOrNull(raw.r),
    altitudeM: typeof raw.alt_baro === 'number' ? feetToMetres(raw.alt_baro) : null,
    typeCode: textOrNull(raw.t),
    groundSpeedMps: raw.gs == null ? null : knotsToMps(raw.gs),
    trackDeg: track == null ? null : wrapDegrees(track),
    verticalRateMps: verticalRateFpm == null ? null : feetPerMinuteToMps(verticalRateFpm),
  })
  return result.success ? result.data : null
}

export function toAircraftList(items: readonly unknown[], bounds: Bounds): Aircraft[] {
  const aircraft: Aircraft[] = []
  for (const item of items) {
    const raw = RawAircraft.safeParse(item)
    if (!raw.success) continue
    const normalised = toAircraft(raw.data, bounds)
    if (normalised) aircraft.push(normalised)
  }
  return aircraft
}

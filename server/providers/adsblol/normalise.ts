import { Aircraft } from '@common/aircraft.ts'
import type { Bounds } from '@common/geo.ts'
import { feetPerMinuteToMps, feetToMetres, knotsToMps } from '@common/units.ts'
import { z } from 'zod'

const MAX_POSITION_AGE_S = 60

// Raw adsb.lol units: alt_baro in feet (or "ground"), gs in knots, baro_rate/geom_rate in ft/min.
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

// Items stay unknown so one bad aircraft can't reject the whole response.
export const RawResponse = z.object({
  now: z.number(),
  ac: z.array(z.unknown()).max(20_000),
})

function textOrNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

function wrapDegrees(deg: number): number {
  // In-range values are returned as is: the modulo adds float noise (309.81 → 309.80999…).
  if (deg >= 0 && deg < 360) return deg
  return ((deg % 360) + 360) % 360
}

function isInBounds([lng, lat]: [number, number], [[west, south], [east, north]]: Bounds): boolean {
  return lng >= west && lng <= east && lat >= south && lat <= north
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

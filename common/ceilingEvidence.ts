import { z } from 'zod'
import type { TrafficSnapshot } from './aircraft.ts'
import { isInBounds, Latitude, Longitude, type Bounds, type LngLat } from './geo.ts'
import { REGION_IDS } from './regions.ts'
import { UAS_CELL_DEG } from './uas.ts'
import { feetToMetres } from './units.ts'

/** Sightings above this pressure altitude are not stored. 3,000 ft MSL. */
export const COLLECT_MAX_MSL_M = feetToMetres(3_000)

/** A low pass is a sighting at or below the drone ceiling plus this buffer. 500 ft. */
export const PASS_BUFFER_M = feetToMetres(500)

/** One aircraft counts once per cell inside this span, so a hovering helicopter is not ten passes. */
export const PASS_BUCKET_MS = 10 * 60 * 1000

/** How far back a ceiling-evidence response looks. */
export const EVIDENCE_WINDOW_MS = 24 * 60 * 60 * 1000

/**
 * A sighting this close above the drone ceiling is stored. 1,000 ft, wider than the 500 ft pass buffer,
 * so the buffer can change later without losing rows already collected.
 */
export const STORE_MARGIN_M = feetToMetres(1_000)

/** One KV value, no expiry: cell key → [ceiling metres AGL, ground metres MSL]. */
export const CELL_INDEX_KEY = 'evidence:cells:v1'

/**
 * Floor index of the cell that contains this point. A point on the east or north edge belongs to the
 * next cell, the same rule as cellAt().
 */
export function cellKey([lng, lat]: LngLat): string {
  return `${Math.floor(lng / UAS_CELL_DEG)}:${Math.floor(lat / UAS_CELL_DEG)}`
}

/**
 * Round index of a stored south-west corner. Corners are rounded to 5 decimals, which can push one
 * just past the true grid line; round still matches cellKey() for a point inside the cell.
 */
export function cellKeyFromCorner([lng, lat]: LngLat): string {
  return `${Math.round(lng / UAS_CELL_DEG)}:${Math.round(lat / UAS_CELL_DEG)}`
}

/** One airborne aircraft in one snapshot, low enough to be worth storing. */
export type Sighting = {
  observedAt: number
  icao24: string
  position: LngLat
  altitudeM: number
}

/** Airborne aircraft with an altitude at or below COLLECT_MAX_MSL_M, inside the bounds. */
export function toSightings(snapshot: TrafficSnapshot, bounds: Bounds, observedAt: number): Sighting[] {
  const sightings: Sighting[] = []
  for (const aircraft of snapshot.aircraft) {
    if (aircraft.onGround || aircraft.altitudeM === null) continue
    if (aircraft.altitudeM > COLLECT_MAX_MSL_M) continue
    if (!isInBounds(aircraft.position, bounds)) continue
    sightings.push({
      observedAt,
      icao24: aircraft.icao24,
      position: aircraft.position,
      altitudeM: aircraft.altitudeM,
    })
  }
  return sightings
}

/** cell key → [ceiling metres AGL, ground metres MSL]. */
export const CellIndex = z.record(z.string(), z.tuple([z.number().nonnegative(), z.number().nonnegative()]))

export type CellIndex = z.infer<typeof CellIndex>

/** Keeps sightings whose cell is in the index and whose height above that ground is within the store margin. */
export function toCandidatePasses(sightings: readonly Sighting[], cellIndex: CellIndex): Sighting[] {
  const kept: Sighting[] = []
  for (const sighting of sightings) {
    const entry = cellIndex[cellKey(sighting.position)]
    if (entry === undefined) continue
    const [ceilingAglM, groundMslM] = entry
    if (sighting.altitudeM - groundMslM > ceilingAglM + STORE_MARGIN_M) continue
    kept.push(sighting)
  }
  return kept
}

export const CeilingEvidenceCell = z
  .object({
    southWest: z.tuple([Longitude, Latitude]),
    ceilingAglM: z.number().nonnegative(),
    passes: z.number().int().positive(),
    aircraft: z.number().int().positive(),
    /** Lowest height above the cell's ground, in metres. Pressure altitude, so it is approximate. */
    lowestAglM: z.number(),
    /** Unix milliseconds of the latest low pass in the window. */
    lastSeen: z.number().int().nonnegative(),
  })
  .refine((cell) => cell.passes >= cell.aircraft, 'passes cannot be fewer than aircraft')

export type CeilingEvidenceCell = z.infer<typeof CeilingEvidenceCell>

/** Counts of low manned passes. Evidence for review: the numbers are not a safety verdict. */
export const CeilingEvidence = z
  .object({
    region: z.enum(REGION_IDS),
    windowStart: z.number().int().nonnegative(),
    windowEnd: z.number().int().nonnegative(),
    minutesExpected: z.number().int().nonnegative(),
    minutesCollected: z.number().int().nonnegative(),
    cells: z.array(CeilingEvidenceCell).max(20_000),
  })
  .refine((evidence) => evidence.windowEnd >= evidence.windowStart, 'window ends before it starts')

export type CeilingEvidence = z.infer<typeof CeilingEvidence>

export type EvidenceAggregate = {
  minutesCollected: number
  cells: CeilingEvidenceCell[]
}

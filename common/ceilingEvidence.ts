import { z } from 'zod'
import { Latitude, Longitude } from './geo.ts'
import { REGION_IDS } from './regions.ts'

export {
  COLLECT_MAX_MSL_M,
  PASS_BUFFER_M,
  PASS_BUCKET_MS,
  STORE_MARGIN_M,
  SURFACE_AGL_M,
  cellKey,
  cellKeyFromCorner,
  parseCellIndex,
  sightingHeightM,
  toStorePasses,
  toSightings,
} from './ceilingMath.ts'
export type { CellIndex, Sighting } from './ceilingMath.ts'

export const EVIDENCE_WINDOW_MS = 24 * 60 * 60 * 1000

// The collector looks up this minute's cells in D1. This key is no longer read on the cron path.
export const CELL_INDEX_KEY = 'evidence:cells:v1'

export const CeilingEvidenceCell = z
  .object({
    southWest: z.tuple([Longitude, Latitude]),
    ceilingAglM: z.number().nonnegative(),
    passes: z.number().int().positive(),
    surfacePasses: z.number().int().nonnegative(),
    otherPasses: z.number().int().nonnegative(),
    aircraft: z.number().int().positive(),
    lowestAglM: z.number(),
    lastSeen: z.number().int().nonnegative(),
    nearAirport: z.string().min(1).max(4).nullable(),
  })
  .refine((cell) => cell.passes >= cell.aircraft, 'passes cannot be fewer than aircraft')
  .refine(
    (cell) => cell.surfacePasses + cell.otherPasses === cell.passes,
    'surfacePasses + otherPasses must equal passes',
  )

export type CeilingEvidenceCell = z.infer<typeof CeilingEvidenceCell>

export const CeilingEvidence = z
  .object({
    region: z.enum(REGION_IDS),
    windowStart: z.number().int().nonnegative(),
    windowEnd: z.number().int().nonnegative(),
    minutesExpected: z.number().int().nonnegative(),
    minutesCollected: z.number().int().nonnegative(),
    passesQnh: z.number().int().nonnegative(),
    passesPressure: z.number().int().nonnegative(),
    qnhIcao: z.string().max(8).nullable(),
    cells: z.array(CeilingEvidenceCell).max(20_000),
  })
  .refine((evidence) => evidence.windowEnd >= evidence.windowStart, 'window ends before it starts')

export type CeilingEvidence = z.infer<typeof CeilingEvidence>

export type EvidenceAggregate = {
  minutesCollected: number
  passesQnh: number
  passesPressure: number
  qnhIcao: string | null
  cells: CeilingEvidenceCell[]
}

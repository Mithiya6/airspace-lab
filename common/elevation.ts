import { z } from 'zod'
import { Latitude, Longitude } from './geo.ts'

/** Points are looked up on a 0.001° grid (about 100 m), so nearby clicks share one answer and one cache entry. */
export const ELEVATION_STEP_DEG = 0.001

// Three decimals is the 0.001° grid; rounding through toFixed avoids float noise like -122.29200000000001.
export function roundToElevationGrid(value: number): number {
  return Number(value.toFixed(3))
}

export const GroundElevation = z.object({
  source: z.enum(['open-meteo', 'fixture']),
  /** The point actually looked up, after rounding to the elevation grid. */
  position: z.tuple([Longitude, Latitude]),
  /**
   * Height of the ground (or water surface) above mean sea level, from a 90 m terrain model, so approximate.
   * Never below 0: a drone over the bay, or over the Delta's few sub-sea-level fields, starts from about sea level.
   */
  groundMslM: z.number().min(0).max(9000),
})

export type GroundElevation = z.infer<typeof GroundElevation>

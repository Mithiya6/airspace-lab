import { z } from 'zod'
import { Latitude, Longitude } from './geo.ts'

export const ELEVATION_STEP_DEG = 0.001

export function roundToElevationGrid(value: number): number {
  return Number(value.toFixed(3))
}

export const GroundElevation = z.object({
  source: z.enum(['open-meteo', 'fixture']),
  position: z.tuple([Longitude, Latitude]),
  groundMslM: z.number().min(0).max(9000),
})

export type GroundElevation = z.infer<typeof GroundElevation>

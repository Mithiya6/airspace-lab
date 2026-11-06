import { z } from 'zod'
import { Latitude, Longitude } from './geo.ts'
import { feetToMetres } from './units.ts'

/** The FAA UAS Facility Map grid: 30 arc-second squares, about 900 m across in the Bay Area. */
export const UAS_CELL_DEG = 30 / 3600

const MAX_CEILING_M = feetToMetres(400)

/**
 * One grid cell. Its ceiling is the height above the ground up to which LAANC can authorize a drone here,
 * not a height that is allowed: the FAA's terms say the map is neither authorization nor proof of compliance.
 */
export const UasCell = z.object({
  /** The cell's south-west corner; the cell runs UAS_CELL_DEG east and north from it. */
  southWest: z.tuple([Longitude, Latitude]),
  /** Above ground level (AGL). 0 means LAANC cannot authorize automatically here. */
  ceilingAglM: z.number().min(0).max(MAX_CEILING_M + 0.01),
})

export type UasCell = z.infer<typeof UasCell>

export const UasGrid = z.object({
  source: z.enum(['faa', 'fixture']),
  /** The facility map's effective date (YYYY-MM-DD), when the source states one. */
  effective: z.iso.date().nullable(),
  cells: z.array(UasCell).max(20_000),
})

export type UasGrid = z.infer<typeof UasGrid>

/**
 * A drone's height becomes a height above sea level only with the ground under it. Class B/C/D limits are
 * MSL and grid ceilings are AGL, so this is the one place the two meet.
 */
export function aglToMsl(heightAglM: number, groundMslM: number): number {
  return groundMslM + heightAglM
}

/** The cell that contains a point, or undefined outside the grid. Cells are matched by their corner. */
export function cellAt(cells: readonly UasCell[], [lng, lat]: [number, number]): UasCell | undefined {
  return cells.find(
    ({ southWest: [west, south] }) => lng >= west && lng < west + UAS_CELL_DEG && lat >= south && lat < south + UAS_CELL_DEG,
  )
}

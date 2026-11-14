import { z } from 'zod'
import { Latitude, Longitude } from './geo.ts'
import { feetToMetres } from './units.ts'
import { UAS_CELL_DEG } from './uasCell.ts'

export { UAS_CELL_DEG }

const MAX_CEILING_M = feetToMetres(400)

export const UasCell = z.object({
  southWest: z.tuple([Longitude, Latitude]),
  ceilingAglM: z.number().min(0).max(MAX_CEILING_M + 0.01),
})

export type UasCell = z.infer<typeof UasCell>

export const UasGrid = z.object({
  source: z.enum(['faa', 'fixture']),
  effective: z.iso.date().nullable(),
  cells: z.array(UasCell).max(20_000),
})

export type UasGrid = z.infer<typeof UasGrid>

export function aglToMsl(heightAglM: number, groundMslM: number): number {
  return groundMslM + heightAglM
}

export function cellAt(cells: readonly UasCell[], [lng, lat]: [number, number]): UasCell | undefined {
  return cells.find(
    ({ southWest: [west, south] }) => lng >= west && lng < west + UAS_CELL_DEG && lat >= south && lat < south + UAS_CELL_DEG,
  )
}

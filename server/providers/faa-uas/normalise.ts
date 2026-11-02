import { UAS_CELL_DEG, UasCell } from '@common/uas.ts'
import { feetToMetres } from '@common/units.ts'
import { z } from 'zod'

// Field names from the FAA_UAS_FacilityMap_Data layer. LATITUDE/LONGITUDE are the cell's centre.
export const RawCell = z.object({
  attributes: z.object({
    CEILING: z.number().nullish(),
    UNIT: z.string().max(16).nullish(),
    MAP_EFF: z.string().max(16).nullish(),
    LATITUDE: z.number().nullish(),
    LONGITUDE: z.number().nullish(),
  }),
})

export type RawCell = z.infer<typeof RawCell>

// Plain ArcGIS JSON (not GeoJSON): we ask for attributes only. Items stay unknown so one bad cell can't
// reject the page; query errors arrive as HTTP 200 with an `error` body, which fails this shape.
export const RawPage = z.object({
  features: z.array(z.unknown()).max(5000),
  exceededTransferLimit: z.boolean().optional(),
})

const HALF_CELL = UAS_CELL_DEG / 2

// Rounded like the FAA's own geometry, so the same corner always prints the same.
function round5(value: number): number {
  return Math.round(value * 1e5) / 1e5
}

export function toCell({ attributes: a }: RawCell): UasCell | null {
  if (a.UNIT !== 'Feet' || a.CEILING == null || a.LATITUDE == null || a.LONGITUDE == null) return null
  const cell = UasCell.safeParse({
    southWest: [round5(a.LONGITUDE - HALF_CELL), round5(a.LATITUDE - HALF_CELL)],
    ceilingAglM: feetToMetres(a.CEILING),
  })
  return cell.success ? cell.data : null
}

export function toCellList(items: readonly unknown[]): UasCell[] {
  return items.flatMap((item) => {
    const raw = RawCell.safeParse(item)
    const cell = raw.success ? toCell(raw.data) : null
    return cell ? [cell] : []
  })
}

/** "10/29/2026" → "2026-10-29". Anything else is null rather than a guess. */
export function toIsoDate(value: string | null | undefined): string | null {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value?.trim() ?? '')
  if (!match) return null
  const [, month = '', day = '', year = ''] = match
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
}

/** The effective date the most cells carry; a mixed grid keeps the majority's cycle. */
export function effectiveDate(items: readonly unknown[]): string | null {
  const counts = new Map<string, number>()
  for (const item of items) {
    const raw = RawCell.safeParse(item)
    const date = raw.success ? toIsoDate(raw.data.attributes.MAP_EFF) : null
    if (date) counts.set(date, (counts.get(date) ?? 0) + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}

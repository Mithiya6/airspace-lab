import { z } from 'zod'
import { Polygon } from './geo.ts'

const AirspaceFloor = z.object({
  altitudeM: z.number().min(0),
  reference: z.enum(['SFC', 'MSL']),
})

const AirspaceCeiling = AirspaceFloor.extend({
  inclusive: z.boolean(),
})

export const AirspaceZone = z
  .object({
    id: z.string().min(1),
    ident: z.string().max(4),
    name: z.string().max(100),
    airspaceClass: z.enum(['B', 'C', 'D']),
    floor: AirspaceFloor,
    ceiling: AirspaceCeiling,
    hours: z.enum(['continuous', 'part-time']),
    polygon: Polygon,
  })
  .refine(
    (zone) => zone.floor.reference !== zone.ceiling.reference || zone.ceiling.altitudeM > zone.floor.altitudeM,
    'Ceiling must be above the floor',
  )

export type AirspaceZone = z.infer<typeof AirspaceZone>

export const AirspaceSnapshot = z.object({
  source: z.enum(['faa', 'fixture']),
  effective: z.object({ from: z.iso.datetime(), to: z.iso.datetime() }).nullable(),
  zones: z.array(AirspaceZone).max(500),
})

export type AirspaceSnapshot = z.infer<typeof AirspaceSnapshot>

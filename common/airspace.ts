import { z } from 'zod'
import { Polygon } from './geo.ts'

/** SFC = above the ground below, MSL = above mean sea level. */
const AirspaceFloor = z.object({
  altitudeM: z.number().min(0),
  reference: z.enum(['SFC', 'MSL']),
})

const AirspaceCeiling = AirspaceFloor.extend({
  // Charts say "to and including" (true) or "to but not including" (false), e.g. a Class D that stops just
  // below the Class C above it.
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
    // Continuous = H24. Part-time hours are published by NOTAM, so the app cannot know if the zone is active.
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
  /** The chart cycle the data belongs to, when the source states it. */
  effective: z.object({ from: z.iso.datetime(), to: z.iso.datetime() }).nullable(),
  zones: z.array(AirspaceZone).max(500),
})

export type AirspaceSnapshot = z.infer<typeof AirspaceSnapshot>

import { z } from 'zod'
import { Latitude, Longitude, Polygon } from './geo.ts'

const Floor = z.discriminatedUnion('reference', [
  z.strictObject({ reference: z.literal('SFC') }),
  z.object({ reference: z.enum(['AGL', 'MSL', 'STD']), altitudeM: z.number().min(0) }),
])

const Ceiling = z.object({
  reference: z.enum(['AGL', 'MSL', 'STD']),
  altitudeM: z.number().positive(),
  inclusive: z.boolean(),
})

const Geometry = z.discriminatedUnion('type', [
  z.object({ type: z.literal('polygon'), polygon: Polygon }),
  z.object({ type: z.literal('circle'), center: z.tuple([Longitude, Latitude]), radiusM: z.number().positive() }),
])

const UtcTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)

const Period = z
  .object({
    from: z.iso.datetime().nullable(),
    to: z.iso.datetime().nullable(),
    daily: z.object({ start: UtcTime, end: UtcTime }).nullable(),
  })
  .refine(({ from, to }) => from === null || to === null || from < to, 'A period must end after it starts')

const Schedule = z.discriminatedUnion('type', [
  z.object({ type: z.literal('continuous') }),
  z.object({ type: z.literal('part-time'), text: z.string().max(300).nullable() }),
  z.object({ type: z.literal('event') }),
  z.object({ type: z.literal('window'), periods: z.array(Period).min(1).max(20) }),
])

const Common = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(120),
  floor: Floor,
  ceiling: Ceiling.nullable(),
  schedule: Schedule,
  geometry: Geometry,
})

export const Restriction = z
  .discriminatedUnion('kind', [
    Common.extend({ kind: z.literal('stadium') }),
    Common.extend({ kind: z.literal('security') }),
    Common.extend({ kind: z.literal('sua'), suaType: z.enum(['A', 'D', 'MOA', 'P', 'R', 'W']) }),
    Common.extend({ kind: z.literal('tfr'), notamId: z.string().regex(/^\d\/\d{4}$/) }),
  ])
  .refine(
    ({ floor, ceiling }) =>
      ceiling === null ||
      floor.reference === 'SFC' ||
      floor.reference !== ceiling.reference ||
      ceiling.altitudeM > floor.altitudeM,
    'Ceiling must be above the floor',
  )

export type Restriction = z.infer<typeof Restriction>

export const RestrictionSnapshot = z.object({
  source: z.enum(['faa', 'faa-tfr', 'fixture']),
  restrictions: z.array(Restriction).max(500),
})

export type RestrictionSnapshot = z.infer<typeof RestrictionSnapshot>

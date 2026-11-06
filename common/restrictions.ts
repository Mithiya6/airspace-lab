import { z } from 'zod'
import { Latitude, Longitude, Polygon } from './geo.ts'

/**
 * Where a height is measured from. SFC is the ground itself; AGL is above the ground below; MSL is above sea
 * level; STD is a flight level on standard pressure (FL190 ≈ 19,000 ft), not a fixed height above sea level.
 * Each needs a different conversion before it can be compared with a drone's height, so they never mix.
 */
const Floor = z.discriminatedUnion('reference', [
  // Strict, so a height sent with SFC is an error instead of being dropped silently.
  z.strictObject({ reference: z.literal('SFC') }),
  z.object({ reference: z.enum(['AGL', 'MSL', 'STD']), altitudeM: z.number().min(0) }),
])

const Ceiling = z.object({
  reference: z.enum(['AGL', 'MSL', 'STD']),
  altitudeM: z.number().positive(),
  // "Up to and including" (true) or "up to but not including" (false).
  inclusive: z.boolean(),
})

const Geometry = z.discriminatedUnion('type', [
  z.object({ type: z.literal('polygon'), polygon: Polygon }),
  // Stadium restrictions are a radius around a published point; a circle keeps them exact.
  z.object({ type: z.literal('circle'), center: z.tuple([Longitude, Latitude]), radiusM: z.number().positive() }),
])

const UtcTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)

/** A published period, in UTC. null `from` or `to` means "not stated" (a permanent TFR has neither). */
const Period = z
  .object({
    from: z.iso.datetime().nullable(),
    to: z.iso.datetime().nullable(),
    // Only between these times of day on each day of the period; `end` before `start` crosses midnight.
    daily: z.object({ start: UtcTime, end: UtcTime }).nullable(),
  })
  .refine(({ from, to }) => from === null || to === null || from < to, 'A period must end after it starts')

/**
 * When a restriction applies, as far as the data says. None of these mean "active now": part-time hours and
 * events are announced elsewhere (NOTAMs, SEAMS), so the app can only repeat what was published.
 */
const Schedule = z.discriminatedUnion('type', [
  z.object({ type: z.literal('continuous') }),
  // The published times of use, shown as written, e.g. "0800 - 2100, MON - FRI".
  z.object({ type: z.literal('part-time'), text: z.string().max(300).nullable() }),
  // From one hour before to one hour after a covered event; event times are not in this data.
  z.object({ type: z.literal('event') }),
  // A TFR can list several separate periods, e.g. three afternoons of an air show.
  z.object({ type: z.literal('window'), periods: z.array(Period).min(1).max(20) }),
])

const Common = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(120),
  floor: Floor,
  /** null means no upper limit (the FAA's "UNLTD"). */
  ceiling: Ceiling.nullable(),
  schedule: Schedule,
  geometry: Geometry,
})

export const Restriction = z
  .discriminatedUnion('kind', [
    Common.extend({ kind: z.literal('stadium') }),
    Common.extend({ kind: z.literal('security') }),
    // FAA codes: A alert, D danger, MOA military operations, P prohibited, R restricted, W warning.
    Common.extend({ kind: z.literal('sua'), suaType: z.enum(['A', 'D', 'MOA', 'P', 'R', 'W']) }),
    // The NOTAM number, e.g. "6/2547".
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

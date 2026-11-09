import { Restriction } from '@common/restrictions.ts'
import { feetToMetres, nauticalMilesToMetres } from '@common/units.ts'
import { z } from 'zod'
import { PolygonGeometry, polygonsOf } from '../arcgis.ts'

const STADIUM_RADIUS_M = nauticalMilesToMetres(3)
const STADIUM_CEILING_AGL_M = feetToMetres(3000)
const MAX_SCHEDULE_TEXT = 300

type Height = { reference: 'MSL' | 'STD'; altitudeM: number }

function toNumber(value: string | number | null | undefined): number | null {
  if (value == null || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function toHeight(value: string | number | null | undefined, unit: string | null | undefined, code: string | null | undefined): Height | null {
  const n = toNumber(value)
  if (n === null) return null
  if (code === 'MSL' && unit === 'FT') return { reference: 'MSL', altitudeM: feetToMetres(n) }
  if (code === 'STD' && unit === 'FL') return { reference: 'STD', altitudeM: feetToMetres(n * 100) }
  return null
}

function toSchedule(timesOfUse: string | null | undefined): Restriction['schedule'] {
  const text = timesOfUse?.replaceAll('%', ' ').replace(/\s+/g, ' ').trim() ?? ''
  if (/^(continuous|cont)$/i.test(text)) return { type: 'continuous' }
  if (text === '') return { type: 'part-time', text: null }
  return { type: 'part-time', text: text.length > MAX_SCHEDULE_TEXT ? `${text.slice(0, MAX_SCHEDULE_TEXT - 1)}…` : text }
}

function partId(id: string, index: number, count: number): string {
  return count === 1 ? id : `${id}-${index}`
}

function valid(candidate: unknown): Restriction[] {
  const parsed = Restriction.safeParse(candidate)
  return parsed.success ? [parsed.data] : []
}

export const RawStadium = z.object({
  geometry: z.object({ type: z.literal('Point'), coordinates: z.tuple([z.number(), z.number()]) }),
  properties: z.object({
    GLOBAL_ID: z.string().min(1).max(64),
    NAME: z.string().max(200).nullish(),
    STATUS_CODE: z.string().max(16).nullish(),
  }),
})

export function toStadium({ geometry, properties: p }: z.infer<typeof RawStadium>): Restriction[] {
  if (p.STATUS_CODE !== 'Open') return []
  return valid({
    id: `stadium-${p.GLOBAL_ID}`,
    kind: 'stadium',
    name: p.NAME?.trim(),
    floor: { reference: 'SFC' },
    ceiling: { reference: 'AGL', altitudeM: STADIUM_CEILING_AGL_M, inclusive: true },
    schedule: { type: 'event' },
    geometry: { type: 'circle', center: geometry.coordinates, radiusM: STADIUM_RADIUS_M },
  })
}

export const RawSecurityArea = z.object({
  geometry: PolygonGeometry,
  properties: z.object({
    FAA_ID: z.string().min(1).max(120),
    Facility: z.string().max(200).nullish(),
    Floor: z.string().max(32).nullish(),
    Ceiling: z.string().max(32).nullish(),
  }),
})

function parseAglFeet(text: string | null | undefined): number | null {
  const match = /^(\d{1,5})' ?AGL$/.exec(text?.trim() ?? '')
  return match ? Number(match[1]) : null
}

export function toSecurityArea({ geometry, properties: p }: z.infer<typeof RawSecurityArea>): Restriction[] {
  const ceilingFt = parseAglFeet(p.Ceiling)
  if (p.Floor?.trim() !== 'Surface' || ceilingFt === null) return []
  const polygons = polygonsOf(geometry)
  return polygons.flatMap((polygon, i) =>
    valid({
      id: partId(`security-${p.FAA_ID}`, i, polygons.length),
      kind: 'security',
      name: p.Facility?.trim(),
      floor: { reference: 'SFC' },
      ceiling: { reference: 'AGL', altitudeM: feetToMetres(ceilingFt), inclusive: true },
      schedule: { type: 'part-time', text: null },
      geometry: { type: 'polygon', polygon },
    }),
  )
}

const VALUE = z.union([z.string().max(16), z.number()]).nullish()
const CODE = z.string().max(16).nullish()

export const RawSpecialUseAirspace = z.object({
  geometry: PolygonGeometry,
  properties: z.object({
    GLOBAL_ID: z.string().min(1).max(64),
    NAME: z.string().max(200).nullish(),
    TYPE_CODE: CODE,
    UPPER_DESC: CODE,
    UPPER_VAL: VALUE,
    UPPER_UOM: CODE,
    UPPER_CODE: CODE,
    LOWER_VAL: VALUE,
    LOWER_UOM: CODE,
    LOWER_CODE: CODE,
    TIMESOFUSE: z.string().max(2000).nullish(),
  }),
})

export function toSpecialUseAirspace({ geometry, properties: p }: z.infer<typeof RawSpecialUseAirspace>): Restriction[] {
  const atSurface = p.LOWER_CODE === 'SFC' && !toNumber(p.LOWER_VAL)
  const floor = atSurface ? { reference: 'SFC' } : toHeight(p.LOWER_VAL, p.LOWER_UOM, p.LOWER_CODE)
  const height = p.UPPER_CODE === 'UNLTD' ? null : toHeight(p.UPPER_VAL, p.UPPER_UOM, p.UPPER_CODE)
  if (!floor || (p.UPPER_CODE !== 'UNLTD' && !height)) return []
  const ceiling = height && { ...height, inclusive: p.UPPER_DESC !== 'TNI' }

  const polygons = polygonsOf(geometry)
  return polygons.flatMap((polygon, i) =>
    valid({
      id: partId(`sua-${p.GLOBAL_ID}`, i, polygons.length),
      kind: 'sua',
      suaType: p.TYPE_CODE,
      name: p.NAME?.trim(),
      floor,
      ceiling,
      schedule: toSchedule(p.TIMESOFUSE),
      geometry: { type: 'polygon', polygon },
    }),
  )
}

export function toRestrictionList<T>(
  items: readonly unknown[],
  schema: z.ZodType<T>,
  toRestrictions: (raw: T) => Restriction[],
): Restriction[] {
  return items.flatMap((item) => {
    const raw = schema.safeParse(item)
    return raw.success ? toRestrictions(raw.data) : []
  })
}

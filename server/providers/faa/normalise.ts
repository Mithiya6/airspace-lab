import { AirspaceZone } from '@common/airspace.ts'
import { feetToMetres } from '@common/units.ts'
import { z } from 'zod'

const PolygonCoordinates = z.array(z.array(z.tuple([z.number(), z.number()])))

const RawGeometry = z.discriminatedUnion('type', [
  z.object({ type: z.literal('Polygon'), coordinates: PolygonCoordinates }),
  z.object({ type: z.literal('MultiPolygon'), coordinates: z.array(PolygonCoordinates) }),
])

// Field names from the FAA Class_Airspace layer. Limits are in feet; codes are SFC or MSL.
export const RawFeature = z.object({
  geometry: RawGeometry,
  properties: z.object({
    GLOBAL_ID: z.string().min(1).max(64),
    IDENT: z.string().max(8).nullish(),
    NAME: z.string().max(200).nullish(),
    CLASS: z.string().max(4).nullish(),
    UPPER_DESC: z.string().max(8).nullish(),
    UPPER_VAL: z.number().nullish(),
    UPPER_UOM: z.string().max(8).nullish(),
    UPPER_CODE: z.string().max(8).nullish(),
    LOWER_VAL: z.number().nullish(),
    LOWER_UOM: z.string().max(8).nullish(),
    LOWER_CODE: z.string().max(8).nullish(),
    WKHR_CODE: z.string().max(16).nullish(),
  }),
})

export type RawFeature = z.infer<typeof RawFeature>

// Items stay unknown so one bad zone can't reject the whole response. ArcGIS reports query errors as
// HTTP 200 with an `error` body, which fails this shape.
export const RawResponse = z.object({
  type: z.literal('FeatureCollection'),
  features: z.array(z.unknown()).max(2000),
  exceededTransferLimit: z.boolean().optional(),
  properties: z.object({ exceededTransferLimit: z.boolean().optional() }).optional(),
})

type Limit = { altitudeM: number; reference: 'SFC' | 'MSL' }

function toLimit(value: number | null | undefined, unit: string | null | undefined, code: string | null | undefined): Limit | null {
  if (code === 'SFC' && !value) return { altitudeM: 0, reference: 'SFC' }
  if (code === 'MSL' && unit === 'FT' && value != null) return { altitudeM: feetToMetres(value), reference: 'MSL' }
  return null
}

function isZoneClass(value: string | null | undefined): value is AirspaceZone['airspaceClass'] {
  return value === 'B' || value === 'C' || value === 'D'
}

export function toZones({ geometry, properties: p }: RawFeature): AirspaceZone[] {
  const floor = toLimit(p.LOWER_VAL, p.LOWER_UOM, p.LOWER_CODE)
  const ceiling = toLimit(p.UPPER_VAL, p.UPPER_UOM, p.UPPER_CODE)
  if (!isZoneClass(p.CLASS) || !floor || !ceiling) return []

  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  return polygons.flatMap((polygon, i) => {
    const zone = AirspaceZone.safeParse({
      id: polygons.length === 1 ? p.GLOBAL_ID : `${p.GLOBAL_ID}-${i}`,
      ident: p.IDENT?.trim() ?? '',
      name: p.NAME?.trim() ?? '',
      airspaceClass: p.CLASS,
      floor,
      ceiling: { ...ceiling, inclusive: p.UPPER_DESC !== 'TNI' },
      hours: p.WKHR_CODE === 'H24' ? 'continuous' : 'part-time',
      polygon,
    })
    return zone.success ? [zone.data] : []
  })
}

export function toZoneList(items: readonly unknown[]): AirspaceZone[] {
  return items.flatMap((item) => {
    const raw = RawFeature.safeParse(item)
    return raw.success ? toZones(raw.data) : []
  })
}

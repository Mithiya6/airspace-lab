import { Airport } from '@common/airports.ts'
import { feetToMetres } from '@common/units.ts'
import { z } from 'zod'

const PointGeometry = z.object({
  type: z.literal('Point'),
  coordinates: z.tuple([z.number(), z.number()]),
})

export const RawAirport = z.object({
  geometry: PointGeometry,
  properties: z.object({
    IDENT: z.string().max(8).nullish(),
    ICAO_ID: z.string().max(8).nullish(),
    NAME: z.string().max(200).nullish(),
    TYPE_CODE: z.string().max(8).nullish(),
    PRIVATEUSE: z.number().nullish(),
    OPERSTATUS: z.string().max(20).nullish(),
    MIL_CODE: z.string().max(8).nullish(),
    ELEVATION: z.number().nullish(),
    SERVCITY: z.string().max(80).nullish(),
  }),
})

export type RawAirport = z.infer<typeof RawAirport>

const KIND = { AD: 'airport', HP: 'heliport', SP: 'seaplane' } as const

function kindOf(code: string | null | undefined): Airport['kind'] | null {
  if (code === 'AD' || code === 'HP' || code === 'SP') return KIND[code]
  return null
}

function blankToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? ''
  return trimmed === '' ? null : trimmed
}

export function toAirport({ geometry, properties: p }: RawAirport): Airport | null {
  const kind = kindOf(p.TYPE_CODE)
  const military = p.MIL_CODE === 'MIL' ? true : p.MIL_CODE === 'CIVIL' ? false : null
  if (!kind || military === null || p.PRIVATEUSE == null || p.ELEVATION == null) return null

  const airport = Airport.safeParse({
    id: p.IDENT?.trim() ?? '',
    ident: p.IDENT?.trim() ?? '',
    icao: blankToNull(p.ICAO_ID),
    name: p.NAME?.trim() ?? '',
    kind,
    privateUse: p.PRIVATEUSE === 1,
    military,
    operational: p.OPERSTATUS === 'OPERATIONAL',
    position: geometry.coordinates,
    elevationM: feetToMetres(p.ELEVATION),
    city: blankToNull(p.SERVCITY),
  })
  return airport.success ? airport.data : null
}

export function toAirportList(items: readonly unknown[]): Airport[] {
  return items.flatMap((item) => {
    const raw = RawAirport.safeParse(item)
    const airport = raw.success ? toAirport(raw.data) : null
    return airport ? [airport] : []
  })
}

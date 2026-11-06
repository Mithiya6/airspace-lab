import type { Bounds, LngLat } from '@common/geo.ts'
import { Restriction } from '@common/restrictions.ts'
import { feetToMetres } from '@common/units.ts'
import { XMLParser } from 'fast-xml-parser'
import { z } from 'zod'
import { PolygonGeometry, polygonsOf } from '../arcgis.ts'
import { UpstreamError } from '../errors.ts'

// Unlike the chart layers, nothing here is dropped quietly: a skipped TFR would read as "no TFR here", so
// anything unexpected fails the whole answer and the app says "TFRs unavailable".
function unexpected(what: string): never {
  throw new UpstreamError(`FAA TFR feed: ${what}`)
}

// "6/2547-1-FDC-F" → "6/2547". A NOTAM with several areas is listed once per area.
const NOTAM_KEY = /^(\d\/\d{4})-/

export const RawTfrList = z.object({
  type: z.literal('FeatureCollection'),
  features: z
    .array(z.object({ geometry: PolygonGeometry, properties: z.object({ NOTAM_KEY: z.string().regex(NOTAM_KEY) }) }))
    .max(1000),
})

function boundsOverlap([[west, south], [east, north]]: Bounds, positions: readonly LngLat[]): boolean {
  const lngs = positions.map(([lng]) => lng)
  const lats = positions.map(([, lat]) => lat)
  return Math.min(...lngs) <= east && Math.max(...lngs) >= west && Math.min(...lats) <= north && Math.max(...lats) >= south
}

/**
 * The NOTAM numbers of every TFR whose outline's bounding box touches the bounds. A box test can include a
 * TFR that only comes near; the detail outline decides the rest, so nothing nearby is missed.
 */
export function tfrIdsIn(list: unknown, bounds: Bounds): string[] {
  const parsed = RawTfrList.safeParse(list)
  if (!parsed.success) unexpected('the list has an unexpected shape')
  const ids = parsed.data.features
    .filter(({ geometry }) => boundsOverlap(bounds, polygonsOf(geometry).flat(2)))
    .map(({ properties }) => NOTAM_KEY.exec(properties.NOTAM_KEY)?.[1] ?? unexpected('a NOTAM key without a number'))
  return [...new Set(ids)].sort()
}

// The detail file is AIXM-like XML. Tags that can repeat are always arrays, so one area and five look alike.
const REPEATED_TAGS = new Set(['TFRAreaGroup', 'Avx', 'ScheduleGroup'])
const xml = new XMLParser({ ignoreAttributes: true, parseTagValue: false, isArray: (tag) => REPEATED_TAGS.has(tag) })

const Text = z.string().max(500)

const RawScheduleGroup = z.object({
  isTimeSeparate: z.enum(['TRUE', 'FALSE']),
  dateEffective: Text.optional(),
  dateExpire: Text.optional(),
  startTime: Text.optional(),
  endTime: Text.optional(),
})

const RawArea = z.object({
  aseTFRArea: z.object({
    AseUid: z.object({ codeId: Text }),
    txtName: Text.optional(),
    codeDistVerLower: Text,
    valDistVerLower: Text,
    uomDistVerLower: Text,
    codeDistVerUpper: Text,
    valDistVerUpper: Text,
    uomDistVerUpper: Text,
    codeExclVerUpper: Text,
    ScheduleGroup: z.array(RawScheduleGroup).max(20).optional(),
  }),
  abdMergedArea: z.object({ Avx: z.array(z.object({ geoLat: Text, geoLong: Text })).min(3).max(5000) }),
})

const RawTfrDetail = z.object({
  'XNOTAM-Update': z.object({
    Group: z.object({
      Add: z.object({
        Not: z.object({
          // Missing on permanent TFRs, e.g. 4/3635 (Disneyland), whose NOTAM ends "1410271500-PERM".
          dateEffective: Text.optional(),
          dateExpire: Text.optional(),
          AffLocGroup: z.object({ txtNameCity: Text.optional() }).optional(),
          TfrNot: z.object({ TFRAreaGroup: z.array(RawArea).min(1).max(20) }),
        }),
      }),
    }),
  }),
})

type RawArea = z.infer<typeof RawArea>['aseTFRArea']
type Height = { reference: 'AGL' | 'MSL' | 'STD'; altitudeM: number }

// HEI is height above the ground (AGL); ALT is altitude, in feet above sea level or as a flight level.
function toHeight(code: string, value: string, unit: string): Height {
  if (!/^\d{1,5}$/.test(value)) unexpected(`height "${value}"`)
  const n = Number(value)
  if (code === 'HEI' && unit === 'FT') return { reference: 'AGL', altitudeM: feetToMetres(n) }
  if (code === 'ALT' && unit === 'FT') return { reference: 'MSL', altitudeM: feetToMetres(n) }
  if (code === 'ALT' && unit === 'FL') return { reference: 'STD', altitudeM: feetToMetres(n * 100) }
  return unexpected(`height reference ${code} ${unit}`)
}

function toFloor(area: RawArea): Restriction['floor'] {
  if (area.codeDistVerLower === 'HEI' && area.valDistVerLower === '0') return { reference: 'SFC' }
  return toHeight(area.codeDistVerLower, area.valDistVerLower, area.uomDistVerLower)
}

function toCeiling(area: RawArea): Restriction['ceiling'] {
  const height = toHeight(area.codeDistVerUpper, area.valDistVerUpper, area.uomDistVerUpper)
  if (area.codeExclVerUpper === 'INCLUDE') return { ...height, inclusive: true }
  if (area.codeExclVerUpper === 'EXCLUDE') return { ...height, inclusive: false }
  return unexpected(`ceiling inclusion "${area.codeExclVerUpper}"`)
}

// Times are UTC without a zone, e.g. "2027-03-14T09:59:00". The NOTAM text confirms it ("UNTIL 2703140959
// UTC (0159 LOCAL)"); codeTimeZone is only the zone the FAA shows times in.
const LOCAL_DATE_TIME = /^\d{4}-\d{2}-\d{2}T(\d{2}:\d{2}):\d{2}$/

function toUtc(value: string | undefined): string | null {
  if (value === undefined || value === '') return null
  return LOCAL_DATE_TIME.test(value) ? `${value}Z` : unexpected(`date "${value}"`)
}

function toTimeOfDay(value: string | undefined): string {
  return LOCAL_DATE_TIME.exec(value ?? '')?.[1] ?? unexpected(`time of day "${value}"`)
}

type NotamDates = { dateEffective?: string | undefined; dateExpire?: string | undefined }

// Each schedule group is one period; "time separate" ones apply only between the same hours every day.
function toSchedule(area: RawArea, notam: NotamDates): Restriction['schedule'] {
  const groups = area.ScheduleGroup ?? []
  const periods = groups.map((group) => ({
    from: toUtc(group.dateEffective),
    to: toUtc(group.dateExpire),
    daily: group.isTimeSeparate === 'TRUE' ? { start: toTimeOfDay(group.startTime), end: toTimeOfDay(group.endTime) } : null,
  }))
  if (periods.length > 0) return { type: 'window', periods }
  return { type: 'window', periods: [{ from: toUtc(notam.dateEffective), to: toUtc(notam.dateExpire), daily: null }] }
}

// "39.30098401N", "121.4375W" → signed decimal degrees.
function toDegrees(value: string, positive: string, negative: string): number {
  const match = /^(\d{1,3}(?:\.\d+)?)([A-Z])$/.exec(value)
  if (!match || (match[2] !== positive && match[2] !== negative)) return unexpected(`coordinate "${value}"`)
  return match[2] === positive ? Number(match[1]) : -Number(match[1])
}

function toRing(vertices: readonly { geoLat: string; geoLong: string }[]): LngLat[] {
  const ring = vertices.map(({ geoLat, geoLong }): LngLat => [toDegrees(geoLong, 'E', 'W'), toDegrees(geoLat, 'N', 'S')])
  const [first] = ring
  const last = ring.at(-1)
  return first && last && (first[0] !== last[0] || first[1] !== last[1]) ? [...ring, first] : ring
}

function toName(city: string | undefined, area: RawArea, areaCount: number, notamId: string): string {
  const place = city?.trim().replace(/,+$/, '') || `TFR ${notamId}`
  const areaName = area.txtName?.trim()
  const name = areaCount > 1 && areaName ? `${place}, ${areaName}` : place
  return name.length > 120 ? `${name.slice(0, 119)}…` : name
}

/** One restriction per area of the NOTAM, each with its own outline, limits and periods. */
export function toTfrRestrictions(notamId: string, detailXml: string): Restriction[] {
  let tree: unknown
  try {
    tree = xml.parse(detailXml)
  } catch {
    return unexpected(`detail for ${notamId} is not XML`)
  }
  const detail = RawTfrDetail.safeParse(tree)
  if (!detail.success) return unexpected(`detail for ${notamId} has an unexpected shape`)

  const notam = detail.data['XNOTAM-Update'].Group.Add.Not
  const groups = notam.TfrNot.TFRAreaGroup
  return groups.map(({ aseTFRArea: area, abdMergedArea }) => {
    const restriction = Restriction.safeParse({
      id: `tfr-${notamId}-${area.AseUid.codeId}`,
      kind: 'tfr',
      notamId,
      name: toName(notam.AffLocGroup?.txtNameCity, area, groups.length, notamId),
      floor: toFloor(area),
      ceiling: toCeiling(area),
      schedule: toSchedule(area, notam),
      geometry: { type: 'polygon', polygon: [toRing(abdMergedArea.Avx)] },
    })
    return restriction.success ? restriction.data : unexpected(`area ${area.AseUid.codeId} of ${notamId} is invalid`)
  })
}

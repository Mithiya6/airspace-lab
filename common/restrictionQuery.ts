import { isInPolygon } from './airspaceQuery.ts'
import type { LngLat } from './geo.ts'
import type { Restriction } from './restrictions.ts'

const EARTH_RADIUS_M = 6_371_000

/** Great-circle distance; exact enough for a 3 NM stadium radius at any latitude. */
function distanceM([lng1, lat1]: LngLat, [lng2, lat2]: LngLat): number {
  const rad = Math.PI / 180
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a))
}

export function isOverPoint({ geometry }: Restriction, point: LngLat): boolean {
  return geometry.type === 'circle' ? distanceM(geometry.center, point) <= geometry.radiusM : isInPolygon(point, geometry.polygon)
}

/** Whether a height is within a restriction's limits. "unknown" when a limit needs a ground height we lack. */
export type VerticalFit = 'inside' | 'outside' | 'unknown'

type Height = Readonly<{ heightAglM: number; groundMslM: number | null }>
type Limit = { reference: 'AGL' | 'MSL' | 'STD'; altitudeM: number }
type Step = 'yes' | 'no' | 'unknown'

/**
 * The drone's height in the same system as this limit. AGL is the slider. MSL needs the ground.
 * STD is a flight level; at drone heights it is far above, so treating it as MSL does not change the
 * answer — it only matters that we refuse to guess without the ground.
 */
function droneHeightFor(limit: Limit, { heightAglM, groundMslM }: Height): number | null {
  if (limit.reference === 'AGL') return heightAglM
  return groundMslM === null ? null : groundMslM + heightAglM
}

function isAboveFloor(floor: Restriction['floor'], height: Height): Step {
  if (floor.reference === 'SFC') return 'yes'
  const drone = droneHeightFor(floor, height)
  if (drone === null) return 'unknown'
  return drone >= floor.altitudeM ? 'yes' : 'no'
}

function isBelowCeiling(ceiling: Restriction['ceiling'], height: Height): Step {
  if (ceiling === null) return 'yes'
  const drone = droneHeightFor(ceiling, height)
  if (drone === null) return 'unknown'
  const inside = ceiling.inclusive ? drone <= ceiling.altitudeM : drone < ceiling.altitudeM
  return inside ? 'yes' : 'no'
}

export function verticalFit({ floor, ceiling }: Restriction, height: Height): VerticalFit {
  const aboveFloor = isAboveFloor(floor, height)
  const belowCeiling = isBelowCeiling(ceiling, height)
  // One known "no" is enough to be outside. Otherwise any unknown step makes the whole answer unknown.
  if (aboveFloor === 'no' || belowCeiling === 'no') return 'outside'
  if (aboveFloor === 'unknown' || belowCeiling === 'unknown') return 'unknown'
  return 'inside'
}

const KIND_ORDER: Record<Restriction['kind'], number> = { tfr: 0, stadium: 1, security: 2, sua: 3 }

/** Restrictions over the point that contain the height, or might (unknown); TFRs first. */
export function restrictionsAt(
  restrictions: readonly Restriction[],
  point: LngLat,
  height: Height,
): { restriction: Restriction; fit: Exclude<VerticalFit, 'outside'> }[] {
  return restrictions
    .filter((restriction) => isOverPoint(restriction, point))
    .flatMap((restriction) => {
      const fit = verticalFit(restriction, height)
      return fit === 'outside' ? [] : [{ restriction, fit }]
    })
    .sort((a, b) => KIND_ORDER[a.restriction.kind] - KIND_ORDER[b.restriction.kind])
}

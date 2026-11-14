import { distanceM, type Bounds, type LngLat } from '@common/geoMath.ts'
import { metresToNauticalMiles } from '@common/units.ts'

const MAX_RADIUS_NM = 250

export function circleCovering([[west, south], [east, north]]: Bounds): { centre: LngLat; radiusNm: number } {
  const centre: LngLat = [(west + east) / 2, (south + north) / 2]
  const radiusNm = Math.ceil(metresToNauticalMiles(distanceM(centre, [east, north])))
  return { centre, radiusNm: Math.min(radiusNm, MAX_RADIUS_NM) }
}

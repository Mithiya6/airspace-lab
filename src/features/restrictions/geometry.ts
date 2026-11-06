import type { LngLat } from '@common/geo.ts'
import type { Restriction } from '@common/restrictions.ts'

const METRES_PER_DEGREE_LAT = 111_320
const CIRCLE_STEPS = 64

/**
 * A closed ring approximating a circle. Treats the Earth as flat around the centre, which is off by
 * centimetres at a stadium's 3 NM; 64 steps keep the outline within ~0.1 % of the true radius.
 */
export function circleRing([lng, lat]: LngLat, radiusM: number, steps = CIRCLE_STEPS): LngLat[] {
  const dLat = radiusM / METRES_PER_DEGREE_LAT
  const dLng = dLat / Math.cos((lat * Math.PI) / 180)
  const ring = Array.from({ length: steps }, (_, i): LngLat => {
    const angle = (2 * Math.PI * i) / steps
    return [lng + dLng * Math.cos(angle), lat + dLat * Math.sin(angle)]
  })
  return [...ring, ...ring.slice(0, 1)]
}

export function ringsOf({ geometry }: Restriction): LngLat[][] {
  return geometry.type === 'circle' ? [circleRing(geometry.center, geometry.radiusM)] : geometry.polygon
}

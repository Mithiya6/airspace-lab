import type { Aircraft } from './aircraft.ts'
import { bearingDeg, distanceM, type LngLat } from './geo.ts'
import { feetToMetres, nauticalMilesToMetres } from './units.ts'

/** How far around a drone check point to look for manned traffic. */
export const NEAR_RADIUS_M = nauticalMilesToMetres(2)
/** Above this height over the ground at the point, an aircraft is not sharing the drone's airspace. */
export const NEAR_CEILING_AGL_M = feetToMetres(2000)

export type NearbyAircraft = Readonly<{
  aircraft: Aircraft
  distanceM: number
  bearingDeg: number
  /** ADS-B pressure altitude minus the ground at the checked point: approximate. */
  heightAboveGroundM: number
}>

/**
 * Airborne ADS-B aircraft within NEAR_RADIUS_M of the point and below NEAR_CEILING_AGL_M over its ground, nearest
 * first. Aircraft without an altitude are left out: their height can't be compared.
 */
export function trafficNear(
  aircraft: readonly Aircraft[],
  point: LngLat,
  groundMslM: number,
): NearbyAircraft[] {
  const near: NearbyAircraft[] = []
  for (const a of aircraft) {
    if (a.onGround || a.altitudeM === null) continue
    const distance = distanceM(point, a.position)
    const heightAboveGroundM = a.altitudeM - groundMslM
    if (distance > NEAR_RADIUS_M || heightAboveGroundM > NEAR_CEILING_AGL_M) continue
    near.push({ aircraft: a, distanceM: distance, bearingDeg: bearingDeg(point, a.position), heightAboveGroundM })
  }
  return near.sort((a, b) => a.distanceM - b.distanceM)
}

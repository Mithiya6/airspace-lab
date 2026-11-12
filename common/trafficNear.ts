import type { Aircraft } from './aircraft.ts'
import type { AltimeterReading } from './altitude.ts'
import { mslAltitudeM } from './altitude.ts'
import { bearingDeg, distanceM, type LngLat } from './geo.ts'
import { feetToMetres, nauticalMilesToMetres } from './units.ts'

export const NEAR_RADIUS_M = nauticalMilesToMetres(2)
export const NEAR_CEILING_AGL_M = feetToMetres(2000)

export type NearbyAircraft = Readonly<{
  aircraft: Aircraft
  distanceM: number
  bearingDeg: number
  heightAboveGroundM: number
}>

export function trafficNear(
  aircraft: readonly Aircraft[],
  point: LngLat,
  groundMslM: number,
  altimeter: AltimeterReading | null = null,
): NearbyAircraft[] {
  const near: NearbyAircraft[] = []
  for (const a of aircraft) {
    if (a.onGround || a.altitudeM === null) continue
    const distance = distanceM(point, a.position)
    const altitudeM = mslAltitudeM(a.altitudeM, altimeter)
    if (altitudeM === null) continue
    const heightAboveGroundM = altitudeM - groundMslM
    if (distance > NEAR_RADIUS_M || heightAboveGroundM > NEAR_CEILING_AGL_M) continue
    near.push({ aircraft: a, distanceM: distance, bearingDeg: bearingDeg(point, a.position), heightAboveGroundM })
  }
  return near.sort((a, b) => a.distanceM - b.distanceM)
}

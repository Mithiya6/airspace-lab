import type { AirspaceZone } from '@common/airspace.ts'
import { zonesAt } from '@common/airspaceQuery.ts'
import type { LngLat } from '@common/geo.ts'
import { aglToMsl, cellAt, type UasCell } from '@common/uas.ts'

/**
 * One fact about flying a drone at a point and height. Facts only: none of these says whether a flight is
 * allowed, because the facility map's own terms rule that out (it is "neither FAA authorization to operate
 * nor evidence of compliance").
 */
export type DroneFinding =
  | { kind: 'laanc'; ceilingAglM: number; heightAglM: number }
  | { kind: 'laanc-none' }
  | { kind: 'airspace'; zone: AirspaceZone; heightMslM: number; groundMslM: number }
  | { kind: 'airspace-clear'; heightMslM: number; groundMslM: number }
  | { kind: 'airspace-unchecked' }

export type DroneCheckInput = Readonly<{
  point: LngLat
  /** The drone's height above the ground. */
  heightAglM: number
  /** The ground under the point, above sea level. Null while unknown or after the lookup failed. */
  groundMslM: number | null
  cells: readonly UasCell[]
  zones: readonly AirspaceZone[]
}>

/**
 * The two halves need different heights. The LAANC grid is in feet above ground, so it is compared with the
 * drone's AGL height directly. Class B/C/D limits are above sea level, so the drone's height is stood on the
 * ground first (aglToMsl) and then asked of the same zonesAt that places aircraft.
 */
export function droneCheck({ point, heightAglM, groundMslM, cells, zones }: DroneCheckInput): DroneFinding[] {
  const cell = cellAt(cells, point)
  const laanc: DroneFinding = cell ? { kind: 'laanc', ceilingAglM: cell.ceilingAglM, heightAglM } : { kind: 'laanc-none' }

  // Without the ground there is no MSL height, but the grid answer above still stands on its own.
  if (groundMslM === null) return [laanc, { kind: 'airspace-unchecked' }]

  const heightMslM = aglToMsl(heightAglM, groundMslM)
  // At 0 ft the drone is on the ground: only zones that start at the surface apply, as for a parked aircraft.
  const inside = zonesAt(zones, { position: point, altitudeM: heightMslM, onGround: heightAglM === 0 })
  if (inside.length === 0) return [laanc, { kind: 'airspace-clear', heightMslM, groundMslM }]
  return [laanc, ...inside.map((zone): DroneFinding => ({ kind: 'airspace', zone, heightMslM, groundMslM }))]
}

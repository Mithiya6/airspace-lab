import type { AirspaceZone } from '@common/airspace.ts'
import { zonesAt } from '@common/airspaceQuery.ts'
import type { LngLat } from '@common/geo.ts'
import { restrictionsAt } from '@common/restrictionQuery.ts'
import type { Restriction } from '@common/restrictions.ts'
import { aglToMsl, cellAt, type UasCell } from '@common/uas.ts'
import type { LoadState } from '../../shared/loadState.ts'

/** One fact at a point and height, including still-loading and failed feeds. Never a permission to fly. */
export type DroneFinding =
  | { kind: 'grid-pending' }
  | { kind: 'grid-unavailable' }
  | { kind: 'laanc'; ceilingAglM: number; heightAglM: number }
  | { kind: 'laanc-none' }
  | { kind: 'ground-pending' }
  | { kind: 'airspace'; zone: AirspaceZone; heightMslM: number; groundMslM: number }
  | { kind: 'airspace-clear'; heightMslM: number; groundMslM: number }
  | { kind: 'airspace-unchecked' }
  | { kind: 'airspace-pending' }
  | { kind: 'airspace-unavailable' }
  | { kind: 'restrictions-pending' }
  | { kind: 'restriction'; restriction: Restriction; fit: 'inside' | 'unknown' }
  | { kind: 'restrictions-unavailable'; source: RestrictionSourceName }
  | { kind: 'restrictions-clear' }
  | { kind: 'outside-region'; regionName: string }

export type RestrictionSourceName = 'tfrs' | 'charted'

/** One restriction list and how its request went, so a failure is never mistaken for an empty list. */
export type RestrictionSource = LoadState<readonly Restriction[]>

export type DroneCheckInput = Readonly<{
  point: LngLat
  heightAglM: number
  grid: LoadState<readonly UasCell[]>
  ground: LoadState<number>
  zones: LoadState<readonly AirspaceZone[]>
  tfrs: RestrictionSource
  charted: RestrictionSource
}>

/** Grid, airspace and restrictions independently, so a missing feed is never read as empty. */
export function droneCheck(input: DroneCheckInput): DroneFinding[] {
  return [...gridFindings(input), ...airspaceFindings(input), ...restrictionFindings(input)]
}

function gridFindings({ grid, point, heightAglM }: DroneCheckInput): DroneFinding[] {
  if (grid.status === 'pending') return [{ kind: 'grid-pending' }]
  if (grid.status === 'error') return [{ kind: 'grid-unavailable' }]
  const cell = cellAt(grid.data, point)
  return [cell ? { kind: 'laanc', ceilingAglM: cell.ceilingAglM, heightAglM } : { kind: 'laanc-none' }]
}

function airspaceFindings({ ground, point, heightAglM, zones }: DroneCheckInput): DroneFinding[] {
  if (zones.status === 'error') return [{ kind: 'airspace-unavailable' }]
  if (ground.status === 'pending') return [{ kind: 'ground-pending' }]
  if (ground.status === 'error') return [{ kind: 'airspace-unchecked' }]
  if (zones.status === 'pending') return [{ kind: 'airspace-pending' }]
  const groundMslM = ground.data
  const heightMslM = aglToMsl(heightAglM, groundMslM)
  // At 0 ft the drone is on the ground: only zones that start at the surface apply, as for a parked aircraft.
  const inside = zonesAt(zones.data, { position: point, altitudeM: heightMslM, onGround: heightAglM === 0 })
  if (inside.length === 0) return [{ kind: 'airspace-clear', heightMslM, groundMslM }]
  return inside.map((zone): DroneFinding => ({ kind: 'airspace', zone, heightMslM, groundMslM }))
}

function restrictionFindings({ point, heightAglM, ground, tfrs, charted }: DroneCheckInput): DroneFinding[] {
  if (tfrs.status === 'pending' || charted.status === 'pending' || ground.status === 'pending') {
    return [{ kind: 'restrictions-pending' }]
  }
  const groundMslM = ground.status === 'ready' ? ground.data : null
  const answered = [tfrs, charted].flatMap((source) => (source.status === 'ready' ? source.data : []))
  const found = restrictionsAt(answered, point, { heightAglM, groundMslM }).map(
    ({ restriction, fit }): DroneFinding => ({ kind: 'restriction', restriction, fit }),
  )
  const unavailable = (['tfrs', 'charted'] as const).flatMap((source): DroneFinding[] =>
    (source === 'tfrs' ? tfrs : charted).status === 'error' ? [{ kind: 'restrictions-unavailable', source }] : [],
  )
  if (found.length === 0 && unavailable.length === 0) return [{ kind: 'restrictions-clear' }]
  return [...found, ...unavailable]
}

import type { Aircraft } from './aircraft.ts'
import type { AirspaceZone } from './airspace.ts'
import type { LngLat } from './geo.ts'

type Ring = AirspaceZone['polygon'][number]
export type AircraftPosition = Pick<Aircraft, 'position' | 'altitudeM' | 'onGround'>

const CLASS_ORDER: Record<AirspaceZone['airspaceClass'], number> = { B: 0, C: 1, D: 2 }

function isInRing([x, y]: LngLat, ring: Ring): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i] ?? [0, 0]
    const [xj, yj] = ring[j] ?? [0, 0]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

export function isInPolygon(point: LngLat, [outline, ...holes]: AirspaceZone['polygon']): boolean {
  return outline !== undefined && isInRing(point, outline) && !holes.some((hole) => isInRing(point, hole))
}

function isWithinLimits({ floor, ceiling }: AirspaceZone, { altitudeM, onGround }: AircraftPosition): boolean {
  if (onGround) return floor.reference === 'SFC'
  if (altitudeM === null || ceiling.reference !== 'MSL') return false
  const aboveFloor = floor.reference === 'SFC' || altitudeM >= floor.altitudeM
  const belowCeiling = ceiling.inclusive ? altitudeM <= ceiling.altitudeM : altitudeM < ceiling.altitudeM
  return aboveFloor && belowCeiling
}

export function zonesOver(zones: readonly AirspaceZone[], point: LngLat): AirspaceZone[] {
  return zones
    .filter((zone) => isInPolygon(point, zone.polygon))
    .sort((a, b) => a.floor.altitudeM - b.floor.altitudeM || CLASS_ORDER[a.airspaceClass] - CLASS_ORDER[b.airspaceClass])
}

export function zonesAt(zones: readonly AirspaceZone[], position: AircraftPosition): AirspaceZone[] {
  return zones
    .filter((zone) => isWithinLimits(zone, position) && isInPolygon(position.position, zone.polygon))
    .sort((a, b) => CLASS_ORDER[a.airspaceClass] - CLASS_ORDER[b.airspaceClass] || a.floor.altitudeM - b.floor.altitudeM)
}

import type { AirspaceZone } from '@common/airspace.ts'
import type { Bounds } from '@common/geo.ts'

/** One airport's zones of one class, e.g. all 17 shelves of SFO Class B. */
export type ZoneGroup = {
  key: string
  ident: string
  airspaceClass: AirspaceZone['airspaceClass']
  zones: AirspaceZone[]
  /** The zone to open in Details: the lowest one, which is the core around the airport. */
  primary: AirspaceZone
}

const CLASS_ORDER: Record<AirspaceZone['airspaceClass'], number> = { B: 0, C: 1, D: 2 }

// Box overlap, not exact shape overlap: a zone whose bounding box reaches into the view is close enough
// to list, and it costs a few comparisons instead of polygon clipping.
function touchesView(zone: AirspaceZone, [[west, south], [east, north]]: Bounds): boolean {
  const outline = zone.polygon[0] ?? []
  const lngs = outline.map(([lng]) => lng)
  const lats = outline.map(([, lat]) => lat)
  return Math.min(...lngs) <= east && Math.max(...lngs) >= west && Math.min(...lats) <= north && Math.max(...lats) >= south
}

export function groupZonesInView(zones: readonly AirspaceZone[], view: Bounds | null): ZoneGroup[] {
  const groups = new Map<string, AirspaceZone[]>()
  for (const zone of zones) {
    if (view && !touchesView(zone, view)) continue
    const key = `${zone.ident}-${zone.airspaceClass}`
    groups.set(key, [...(groups.get(key) ?? []), zone])
  }

  return [...groups]
    .flatMap(([key, members]) => {
      const sorted = [...members].sort((a, b) => a.floor.altitudeM - b.floor.altitudeM)
      const primary = sorted[0]
      return primary ? [{ key, ident: primary.ident, airspaceClass: primary.airspaceClass, zones: sorted, primary }] : []
    })
    .sort((a, b) => CLASS_ORDER[a.airspaceClass] - CLASS_ORDER[b.airspaceClass] || a.ident.localeCompare(b.ident))
}

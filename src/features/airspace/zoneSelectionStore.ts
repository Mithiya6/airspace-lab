import type { LngLat } from '@common/geo.ts'
import { create } from 'zustand'

type ZoneSelection = {
  // Only the ID, like the aircraft selection: the zone itself is read from the latest airspace data.
  selectedId: string | null
  // Where the map was clicked, so Details can list every zone over that spot. Null when a zone was picked
  // from a list, which names one zone, not a place.
  point: LngLat | null
  select: (zoneId: string | null) => void
  selectAt: (point: LngLat, zoneId: string) => void
  /** A place with no zone picked yet: an empty-map click, or coordinates typed in. */
  selectPoint: (point: LngLat) => void
  /** Another zone in the same stack: the point stays. */
  selectInStack: (zoneId: string) => void
}

export const useZoneSelection = create<ZoneSelection>()((set) => ({
  selectedId: null,
  point: null,
  select: (zoneId) => set({ selectedId: zoneId, point: null }),
  selectAt: (point, zoneId) => set({ selectedId: zoneId, point }),
  selectPoint: (point) => set({ selectedId: null, point }),
  selectInStack: (zoneId) => set({ selectedId: zoneId }),
}))

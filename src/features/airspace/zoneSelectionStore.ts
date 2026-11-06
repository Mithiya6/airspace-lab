import type { LngLat } from '@common/geo.ts'
import { create } from 'zustand'

type ZoneSelection = {
  selectedId: string | null
  point: LngLat | null
  select: (zoneId: string | null) => void
  selectAt: (point: LngLat, zoneId: string) => void
  selectPoint: (point: LngLat) => void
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

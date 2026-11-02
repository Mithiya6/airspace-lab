import type { Bounds } from '@common/geo.ts'
import { create } from 'zustand'

type MapView = {
  // null until the map has loaded; panels treat that as "the whole region".
  bounds: Bounds | null
  /** The map's width on screen, for anything sized in pixels (like when grid numbers fit). */
  widthPx: number
  setView: (bounds: Bounds, widthPx: number) => void
}

export const useMapView = create<MapView>()((set) => ({
  bounds: null,
  widthPx: 0,
  setView: (bounds, widthPx) => set({ bounds, widthPx }),
}))

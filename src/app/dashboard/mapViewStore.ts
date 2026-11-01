import type { Bounds } from '@common/geo.ts'
import { create } from 'zustand'

type MapView = {
  // null until the map has loaded; panels treat that as "the whole region".
  bounds: Bounds | null
  setBounds: (bounds: Bounds) => void
}

export const useMapView = create<MapView>()((set) => ({
  bounds: null,
  setBounds: (bounds) => set({ bounds }),
}))

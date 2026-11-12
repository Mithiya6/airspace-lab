import { create } from 'zustand'

type AircraftSelection = {
  selectedId: string | null
  select: (icao24: string | null) => void
}

export const useAircraftSelection = create<AircraftSelection>()((set) => ({
  selectedId: null,
  select: (icao24) => set({ selectedId: icao24 }),
}))

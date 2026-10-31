import { create } from 'zustand'

type AircraftSelection = {
  // Only the ID: the aircraft itself is read from the latest traffic data, so it never goes stale.
  selectedId: string | null
  select: (icao24: string | null) => void
}

export const useAircraftSelection = create<AircraftSelection>()((set) => ({
  selectedId: null,
  select: (icao24) => set({ selectedId: icao24 }),
}))

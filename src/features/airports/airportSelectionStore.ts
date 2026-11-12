import { create } from 'zustand'

type AirportSelection = {
  selectedId: string | null
  select: (airportId: string | null) => void
}

export const useAirportSelection = create<AirportSelection>()((set) => ({
  selectedId: null,
  select: (airportId) => set({ selectedId: airportId }),
}))

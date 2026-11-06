import { create } from 'zustand'

type DroneCheckMode = {
  active: boolean
  setActive: (active: boolean) => void
}

export const useDroneCheckMode = create<DroneCheckMode>()((set) => ({
  active: false,
  setActive: (active) => set({ active }),
}))

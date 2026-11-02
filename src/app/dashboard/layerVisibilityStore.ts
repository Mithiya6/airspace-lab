import { z } from 'zod'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const MAP_LAYER_IDS = ['traffic', 'airspace', 'uasGrid'] as const

export type MapLayerId = (typeof MAP_LAYER_IDS)[number]

type LayerVisibility = {
  visible: Record<MapLayerId, boolean>
  setVisible: (id: MapLayerId, visible: boolean) => void
}

const SavedLayers = z.object({ visible: z.record(z.string(), z.boolean()) })

export const useLayerVisibility = create<LayerVisibility>()(
  persist(
    (set) => ({
      // The drone grid starts off: 3,300 tinted squares over the Bay is a lot to show before anyone asks.
      visible: { traffic: true, airspace: true, uasGrid: false },
      setVisible: (id, visible) => set((state) => ({ visible: { ...state.visible, [id]: visible } })),
    }),
    {
      name: 'airspace-lab:layers',
      version: 1,
      partialize: (state) => ({ visible: state.visible }),
      // Storage is untrusted, and layers added after a save must keep their default instead of becoming undefined.
      merge: (persisted, current) => {
        const parsed = SavedLayers.safeParse(persisted)
        const saved = parsed.success ? parsed.data.visible : {}
        const visible = { ...current.visible }
        for (const id of MAP_LAYER_IDS) visible[id] = saved[id] ?? current.visible[id]
        return { ...current, visible }
      },
    },
  ),
)

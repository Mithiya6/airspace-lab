import { z } from 'zod'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const MAP_LAYER_IDS = ['traffic', 'airspace', 'tfrs', 'restrictions', 'uasGrid', 'ceilingEvidence'] as const

export type MapLayerId = (typeof MAP_LAYER_IDS)[number]

type LayerVisibility = {
  visible: Record<MapLayerId, boolean>
  setVisible: (id: MapLayerId, visible: boolean) => void
}

const SavedLayers = z.object({ visible: z.record(z.string(), z.boolean()) })

export const useLayerVisibility = create<LayerVisibility>()(
  persist(
    (set) => ({
      visible: { traffic: true, airspace: true, tfrs: true, restrictions: true, uasGrid: false, ceilingEvidence: false },
      setVisible: (id, visible) => set((state) => ({ visible: { ...state.visible, [id]: visible } })),
    }),
    {
      name: 'airspace-lab:layers',
      version: 1,
      partialize: (state) => ({ visible: state.visible }),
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

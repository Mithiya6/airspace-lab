import type { EvidenceWindow } from '@common/ceilingEvidence.ts'
import { create } from 'zustand'

type EvidenceWindowState = {
  window: EvidenceWindow
  setWindow: (window: EvidenceWindow) => void
}

export const useEvidenceWindow = create<EvidenceWindowState>((set) => ({
  window: '24h',
  setWindow: (window) => set({ window }),
}))

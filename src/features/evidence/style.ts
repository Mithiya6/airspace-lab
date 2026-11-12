import { MAP_HEX } from '../../map/palette.ts'

export const EVIDENCE_HEX = MAP_HEX.selection

export const PASS_STEPS = [
  { minPasses: 1, fillAlpha: 0.16, label: '1 pass' },
  { minPasses: 2, fillAlpha: 0.28, label: '2–3 passes' },
  { minPasses: 4, fillAlpha: 0.42, label: '4–9 passes' },
  { minPasses: 10, fillAlpha: 0.56, label: '10 or more passes' },
] as const

export type PassStep = (typeof PASS_STEPS)[number]

export function passStep(passes: number): PassStep | null {
  if (!Number.isInteger(passes) || passes < 1) return null
  let found: PassStep | null = null
  for (const step of PASS_STEPS) {
    if (passes >= step.minPasses) found = step
  }
  return found
}

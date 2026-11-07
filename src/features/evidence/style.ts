import { MAP_HEX } from '../../map/palette.ts'

/** Selection cyan. The restriction red and the LAANC yellows already belong to those layers. */
export const EVIDENCE_HEX = MAP_HEX.selection

/**
 * One hue, four strengths. A single pass stays faint; a busy cell is darker.
 * A fifth step would be too close to tell apart on the map.
 */
export const PASS_STEPS = [
  { minPasses: 1, fillAlpha: 0.16, label: '1 pass' },
  { minPasses: 2, fillAlpha: 0.28, label: '2–3 passes' },
  { minPasses: 4, fillAlpha: 0.42, label: '4–9 passes' },
  { minPasses: 10, fillAlpha: 0.56, label: '10 or more passes' },
] as const

export type PassStep = (typeof PASS_STEPS)[number]

/** The strongest step this count reaches, or null when there is nothing to draw. */
export function passStep(passes: number): PassStep | null {
  if (!Number.isInteger(passes) || passes < 1) return null
  let found: PassStep | null = null
  for (const step of PASS_STEPS) {
    if (passes >= step.minPasses) found = step
  }
  return found
}

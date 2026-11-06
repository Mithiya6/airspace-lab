import { metresToFeet } from '@common/units.ts'

export type CeilingBand = 'none' | 'low' | 'high'

// From docs/design/night-ops-tokens.md (uasCeiling*): the lower the ceiling, the stronger the tint, and every
// cell also shows its number, so the meaning never rests on colour alone.
export const CEILING_STYLE: Record<CeilingBand, { hex: string; fillAlpha: number; label: string }> = {
  none: { hex: '#f87171', fillAlpha: 0.2, label: '0 ft: LAANC cannot auto-approve' },
  low: { hex: '#fbbf24', fillAlpha: 0.14, label: '50–150 ft' },
  high: { hex: '#facc15', fillAlpha: 0.07, label: '200–400 ft' },
}

export const CEILING_BANDS: readonly CeilingBand[] = ['none', 'low', 'high']

export const UAS_LABEL_HEX = '#fde68a'

export function ceilingFeet(ceilingAglM: number): number {
  return Math.round(metresToFeet(ceilingAglM))
}

export function ceilingBand(ceilingAglM: number): CeilingBand {
  const feet = ceilingFeet(ceilingAglM)
  if (feet === 0) return 'none'
  return feet < 200 ? 'low' : 'high'
}

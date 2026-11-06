import type { Restriction } from '@common/restrictions.ts'
import { MAP_HEX } from '../../map/palette.ts'

export type RestrictionKind = Restriction['kind']

type KindStyle = {
  fillAlpha: number
  hatched: boolean
  dashed: boolean
  lineWidthPx: number
}

// One hue for every restriction (docs/design/night-ops-tokens.md: tfr), so the kinds differ by pattern
// and line, never by colour alone: hatched TFRs, dashed stadium circles, thin outlines for chart areas.
export const RESTRICTION_HEX = MAP_HEX.restriction

export const KIND_STYLE: Record<RestrictionKind, KindStyle> = {
  tfr: { fillAlpha: 0.45, hatched: true, dashed: false, lineWidthPx: 2 },
  // Only during events, so an outline with no fill: it should not read like a standing restriction.
  stadium: { fillAlpha: 0, hatched: false, dashed: true, lineWidthPx: 1.5 },
  security: { fillAlpha: 0.05, hatched: false, dashed: false, lineWidthPx: 1 },
  sua: { fillAlpha: 0.05, hatched: false, dashed: false, lineWidthPx: 1 },
}

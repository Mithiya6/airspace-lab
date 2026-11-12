import type { Restriction } from '@common/restrictions.ts'
import { MAP_HEX } from '../../map/palette.ts'

export type RestrictionKind = Restriction['kind']

type KindStyle = {
  fillAlpha: number
  hatched: boolean
  dashed: boolean
  lineWidthPx: number
}

export const RESTRICTION_HEX = MAP_HEX.restriction

export const KIND_STYLE: Record<RestrictionKind, KindStyle> = {
  tfr: { fillAlpha: 0.45, hatched: true, dashed: false, lineWidthPx: 2 },
  stadium: { fillAlpha: 0, hatched: false, dashed: true, lineWidthPx: 1.5 },
  security: { fillAlpha: 0.05, hatched: false, dashed: false, lineWidthPx: 1 },
  sua: { fillAlpha: 0.05, hatched: false, dashed: false, lineWidthPx: 1 },
}

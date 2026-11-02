import type { AirspaceZone } from '@common/airspace.ts'
import { MAP_HEX } from '../../map/palette.ts'

type ZoneClass = AirspaceZone['airspaceClass']

// From docs/design/night-ops-tokens.md: C and D share a colour, so D is dashed — never colour alone.
export const CLASS_STYLE: Record<ZoneClass, { hex: string; fillAlpha: number; dashed: boolean; label: string }> = {
  B: { hex: MAP_HEX.classB, fillAlpha: 0.06, dashed: false, label: 'Class B' },
  C: { hex: MAP_HEX.classCD, fillAlpha: 0.05, dashed: false, label: 'Class C' },
  D: { hex: MAP_HEX.classCD, fillAlpha: 0.05, dashed: true, label: 'Class D' },
}

export const ZONE_CLASSES: readonly ZoneClass[] = ['B', 'C', 'D']

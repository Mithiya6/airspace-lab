import type { LngLat } from '@common/geo.ts'
import { UAS_CELL_DEG } from '@common/uas.ts'
import type { Layer } from '@deck.gl/core'
import { SolidPolygonLayer } from '@deck.gl/layers'
import { hexToRgba } from '../../map/palette.ts'
import { EVIDENCE_HEX, passStep } from './style.ts'

export type EvidenceSquare = {
  southWest: LngLat
  /** Colour by non-surface passes (landing/departing near an airfield are excluded). */
  otherPasses: number
}

function square([west, south]: LngLat): LngLat[] {
  const east = west + UAS_CELL_DEG
  const north = south + UAS_CELL_DEG
  return [
    [west, south],
    [east, south],
    [east, north],
    [west, north],
    [west, south],
  ]
}

function fillColor(cell: EvidenceSquare): [number, number, number, number] {
  const step = passStep(cell.otherPasses)
  return hexToRgba(EVIDENCE_HEX, step ? Math.round(step.fillAlpha * 255) : 0)
}

export function createEvidenceLayers(cells: readonly EvidenceSquare[]): Layer[] {
  return [
    new SolidPolygonLayer<EvidenceSquare>({
      id: 'ceiling-evidence-fill',
      data: cells.filter((cell) => passStep(cell.otherPasses) !== null),
      getPolygon: (cell) => square(cell.southWest),
      getFillColor: fillColor,
    }),
  ]
}

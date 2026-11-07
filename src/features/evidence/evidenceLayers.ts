import type { LngLat } from '@common/geo.ts'
import { UAS_CELL_DEG } from '@common/uas.ts'
import type { Layer } from '@deck.gl/core'
import { SolidPolygonLayer } from '@deck.gl/layers'
import { hexToRgba } from '../../map/palette.ts'
import { EVIDENCE_HEX, passStep } from './style.ts'

export type EvidenceSquare = {
  southWest: LngLat
  passes: number
}

/** Same 30″ square as the LAANC grid, rebuilt from the stored south-west corner. */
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
  const step = passStep(cell.passes)
  return hexToRgba(EVIDENCE_HEX, step ? Math.round(step.fillAlpha * 255) : 0)
}

/** Tinted squares for cells that had at least one low pass. Not pickable, so clicks reach the airspace above. */
export function createEvidenceLayers(cells: readonly EvidenceSquare[]): Layer[] {
  return [
    new SolidPolygonLayer<EvidenceSquare>({
      id: 'ceiling-evidence-fill',
      data: cells.filter((cell) => passStep(cell.passes) !== null),
      getPolygon: (cell) => square(cell.southWest),
      getFillColor: fillColor,
    }),
  ]
}

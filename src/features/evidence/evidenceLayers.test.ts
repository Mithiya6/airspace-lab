import type { LngLat } from '@common/geo.ts'
import { UAS_CELL_DEG } from '@common/uas.ts'
import { SolidPolygonLayer } from '@deck.gl/layers'
import { describe, expect, it } from 'vitest'
import { hexToRgba } from '../../map/palette.ts'
import { createEvidenceLayers, type EvidenceSquare } from './evidenceLayers.ts'
import { EVIDENCE_HEX, PASS_STEPS, passStep } from './style.ts'

const corner: LngLat = [-122.25835, 37.50834]

function cell(otherPasses: number, southWest: LngLat = corner): EvidenceSquare {
  return { southWest, otherPasses }
}

function fillLayer(cells: EvidenceSquare[]) {
  const layer = createEvidenceLayers(cells).find((item): item is SolidPolygonLayer<EvidenceSquare> => item instanceof SolidPolygonLayer)
  if (!layer) throw new Error('expected a fill layer')
  return layer
}

const info = { index: 0, data: [] as EvidenceSquare[], target: [] as number[] }

describe('createEvidenceLayers', () => {
  it('maps otherPasses onto the four opacity steps and skips a cell with none', () => {
    const drawn = [cell(1), cell(3), cell(9), cell(10)]
    const fill = fillLayer([cell(0), ...drawn])
    const color = fill.props.getFillColor
    if (typeof color !== 'function') throw new Error('getFillColor should be an accessor')

    expect(fill.props.data).toEqual(drawn)
    expect(fill.props.pickable).toBe(false)
    drawn.forEach((square, index) => {
      const step = PASS_STEPS[index]
      expect(passStep(square.otherPasses)).toBe(step)
      expect(color(square, { ...info, index })).toEqual(hexToRgba(EVIDENCE_HEX, Math.round((step?.fillAlpha ?? 0) * 255)))
    })
  })

  it('does not draw a cell that only has surface passes', () => {
    const fill = fillLayer([{ southWest: corner, otherPasses: 0 }])
    expect(fill.props.data).toEqual([])
  })

  it('rebuilds the 30″ square from the south-west corner', () => {
    const polygon = fillLayer([cell(1)]).props.getPolygon
    if (typeof polygon !== 'function') throw new Error('getPolygon should be an accessor')
    const [west, south] = corner

    expect(polygon(cell(1), info)).toEqual([
      [west, south],
      [west + UAS_CELL_DEG, south],
      [west + UAS_CELL_DEG, south + UAS_CELL_DEG],
      [west, south + UAS_CELL_DEG],
      [west, south],
    ])
  })
})

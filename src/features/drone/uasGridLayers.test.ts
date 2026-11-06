import type { Bounds } from '@common/geo.ts'
import type { UasCell } from '@common/uas.ts'
import { feetToMetres } from '@common/units.ts'
import { SolidPolygonLayer, TextLayer } from '@deck.gl/layers'
import { describe, expect, it } from 'vitest'
import { ceilingBand } from './style.ts'
import { createUasGridLayers } from './uasGridLayers.ts'

const sfo: UasCell = { southWest: [-122.37502, 37.61667], ceilingAglM: 0 }
const sanCarlos: UasCell = { southWest: [-122.25835, 37.50834], ceilingAglM: feetToMetres(50) }
const woodside: UasCell = { southWest: [-122.25002, 37.45834], ceilingAglM: feetToMetres(400) }

const REGION: Bounds = [
  [-123.2, 36.9],
  [-121.4, 38.4],
]
// About 10 km across, around San Carlos.
const ZOOMED: Bounds = [
  [-122.3, 37.48],
  [-122.2, 37.55],
]

// A 1,000 px wide map: the region view puts 216 cells across it (about 5 px each), the zoomed one 12 (about 83 px).
function layers(view: Bounds | null) {
  const all = createUasGridLayers([sfo, sanCarlos, woodside], view, 1000)
  const fill = all.find((l): l is SolidPolygonLayer<UasCell> => l instanceof SolidPolygonLayer)
  const labels = all.find((l): l is TextLayer<UasCell> => l instanceof TextLayer)
  if (!fill || !labels) throw new Error('expected a fill and a label layer')
  return { fill, labels }
}

describe('createUasGridLayers', () => {
  it('draws every cell and is not pickable, so clicks reach the airspace below', () => {
    const { fill } = layers(REGION)
    expect(fill.props.data).toHaveLength(3)
    expect(fill.props.pickable).toBe(false)
  })

  it('writes no numbers at region zoom', () => {
    expect(layers(REGION).labels.props.data).toEqual([])
    expect(layers(null).labels.props.data).toEqual([])
  })

  it('writes numbers only for cells in view once zoomed in', () => {
    // Woodside's cell is south of the zoomed view, so only San Carlos gets a number.
    expect(layers(ZOOMED).labels.props.data).toEqual([sanCarlos])
  })
})

describe('ceilingBand', () => {
  it('sorts ceilings into the three tinted bands', () => {
    expect(ceilingBand(0)).toBe('none')
    expect(ceilingBand(feetToMetres(150))).toBe('low')
    expect(ceilingBand(feetToMetres(200))).toBe('high')
    expect(ceilingBand(feetToMetres(400))).toBe('high')
  })
})

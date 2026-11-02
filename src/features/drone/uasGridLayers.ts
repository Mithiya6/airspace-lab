import type { Bounds, LngLat } from '@common/geo.ts'
import { UAS_CELL_DEG, type UasCell } from '@common/uas.ts'
import type { Layer } from '@deck.gl/core'
import { SolidPolygonLayer, TextLayer } from '@deck.gl/layers'
import { hexToRgb, hexToRgba } from '../../map/palette.ts'
import { CEILING_STYLE, ceilingBand, ceilingFeet, UAS_LABEL_HEX } from './style.ts'

// Numbers only once a cell is this wide on screen, enough for "400" at 11px. Measured in pixels, not
// degrees, so the rule holds on a phone and a wide monitor alike; at region zoom a cell is a few pixels.
const LABEL_MIN_CELL_PX = 22
const LABEL_RGB = hexToRgb(UAS_LABEL_HEX)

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

function centre([west, south]: LngLat): LngLat {
  return [west + UAS_CELL_DEG / 2, south + UAS_CELL_DEG / 2]
}

function isInView([lng, lat]: LngLat, [[west, south], [east, north]]: Bounds): boolean {
  return lng >= west && lng <= east && lat >= south && lat <= north
}

const fillColor = (cell: UasCell) => {
  const { hex, fillAlpha } = CEILING_STYLE[ceilingBand(cell.ceilingAglM)]
  return hexToRgba(hex, Math.round(fillAlpha * 255))
}

/**
 * The drone grid as tinted squares, with each cell's ceiling (ft AGL) written in it when zoomed in.
 * Not pickable: a click goes through to the airspace below, and the drone check reads the grid itself.
 * Draw order matters: this goes under the airspace outlines and the aircraft.
 */
export function createUasGridLayers(cells: readonly UasCell[], view: Bounds | null, viewWidthPx: number): Layer[] {
  const cellPx = view ? (UAS_CELL_DEG / (view[1][0] - view[0][0])) * viewWidthPx : 0
  const labelled = view && cellPx >= LABEL_MIN_CELL_PX ? cells.filter((cell) => isInView(centre(cell.southWest), view)) : []

  return [
    new SolidPolygonLayer<UasCell>({
      id: 'uas-grid-fill',
      data: cells,
      getPolygon: (cell) => square(cell.southWest),
      getFillColor: fillColor,
    }),
    new TextLayer<UasCell>({
      id: 'uas-grid-labels',
      data: labelled,
      getPosition: (cell) => centre(cell.southWest),
      getText: (cell) => String(ceilingFeet(cell.ceilingAglM)),
      getSize: 11,
      fontFamily: '"Public Sans", system-ui, sans-serif',
      characterSet: '0123456789',
      getColor: LABEL_RGB,
    }),
  ]
}

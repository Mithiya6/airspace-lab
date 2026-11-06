import type { Aircraft } from '@common/aircraft.ts'
import type { LngLat } from '@common/geo.ts'
import type { Layer, PickingInfo } from '@deck.gl/core'
import { IconLayer, LineLayer, ScatterplotLayer, TextLayer } from '@deck.gl/layers'
import { hexToRgb, hexToRgba, MAP_HEX, MAP_RGB } from '../../map/palette.ts'
import { altitudeBand, BAND_HEX, byBand } from './altitude.ts'
import { formatDataTag } from './format.ts'

export type AircraftHover = { aircraft: Aircraft; x: number; y: number }

type AircraftLayerOptions = {
  selectedId: string | null
  onSelect: (icao24: string) => void
  onHover: (hover: AircraftHover | null) => void
  /** False lets clicks go through to the map, e.g. while placing a drone check. */
  pickable?: boolean
}

const ICON_SIZE = 64
const PLANE_PATH =
  'M32 3C34.2 3 35 7 35 12V24L58 36V40L35 34V48L44 54V57L33.5 55L32 59L30.5 55L20 57V54L29 48V34L6 40V36L29 24V12C29 7 29.8 3 32 3Z'
const METRES_PER_DEGREE = 111_320
// The tail shows where the aircraft was heading from, not a recorded path. Two minutes keeps it visible
// at region zoom; 45 s was about 6 px, hidden under the icon.
const TAIL_SECONDS = 120

function planeIcon(id: string, fill: string) {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${ICON_SIZE}" height="${ICON_SIZE}" viewBox="0 0 64 64">` +
    `<path d="${PLANE_PATH}" transform="translate(2 2)" fill="#000" fill-opacity="0.45"/>` +
    `<path d="${PLANE_PATH}" fill="${fill}" stroke="${MAP_HEX.aircraftOutline}" stroke-width="1.5" stroke-linejoin="round"/>` +
    `</svg>`
  return { id, url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, width: ICON_SIZE, height: ICON_SIZE, mask: false }
}

// Icons have their outline and shadow baked in, so each altitude band gets its own pre-coloured icon.
const BAND_ICON = byBand((band) => planeIcon(`plane-${band}`, BAND_HEX[band]))
const BAND_RGB = byBand((band) => hexToRgb(BAND_HEX[band]))
const BAND_TAIL = byBand((band) => hexToRgba(BAND_HEX[band], 110))
const SELECTED_ICON = planeIcon('plane-selected', MAP_HEX.selection)
const SELECTED_TAIL = hexToRgba(MAP_HEX.selection, 110)

export function tailStart(a: Aircraft): LngLat | null {
  if (a.trackDeg === null || !a.groundSpeedMps) return null
  const distance = a.groundSpeedMps * TAIL_SECONDS
  const rad = (a.trackDeg * Math.PI) / 180
  const [lng, lat] = a.position
  const dLat = (Math.cos(rad) * distance) / METRES_PER_DEGREE
  const dLng = (Math.sin(rad) * distance) / (METRES_PER_DEGREE * Math.cos((lat * Math.PI) / 180))
  return [lng - dLng, lat - dLat]
}

// Aircraft without a known track are drawn as dots so the map never invents a heading.
export function createAircraftLayers(
  aircraft: readonly Aircraft[],
  { selectedId, onSelect, onHover, pickable = true }: AircraftLayerOptions,
) {
  const hasTrack = (a: Aircraft) => a.trackDeg !== null
  const selected = aircraft.filter((a) => a.icao24 === selectedId)
  const tails = aircraft.flatMap((a) => {
    const start = tailStart(a)
    return start ? [{ aircraft: a, start }] : []
  })

  const handleClick = ({ object }: PickingInfo<Aircraft>) => {
    if (object) onSelect(object.icao24)
  }
  const handleHover = ({ object, x, y }: PickingInfo<Aircraft>) => {
    onHover(object ? { aircraft: object, x, y } : null)
  }

  const dots = (id: string, data: Aircraft[], radius: number, isSelected: boolean) =>
    new ScatterplotLayer<Aircraft>({
      id,
      data,
      pickable,
      getPosition: (a) => a.position,
      getRadius: radius,
      radiusUnits: 'pixels',
      stroked: true,
      getFillColor: (a) => (isSelected ? MAP_RGB.selection : BAND_RGB[altitudeBand(a)]),
      getLineColor: MAP_RGB.aircraftOutline,
      lineWidthUnits: 'pixels',
      getLineWidth: 1.5,
      onClick: handleClick,
      onHover: handleHover,
    })

  const planes = (id: string, data: Aircraft[], size: number, isSelected: boolean) =>
    new IconLayer<Aircraft>({
      id,
      data,
      pickable,
      getPosition: (a) => a.position,
      getIcon: (a) => (isSelected ? SELECTED_ICON : BAND_ICON[altitudeBand(a)]),
      getSize: (a) => (altitudeBand(a) === 'low' && !isSelected ? size + 4 : size),
      sizeUnits: 'pixels',
      // deck.gl rotates counter-clockwise; compass tracks run clockwise from north.
      getAngle: (a) => -(a.trackDeg ?? 0),
      onClick: handleClick,
      onHover: handleHover,
    })

  const layers: Layer[] = [
    new LineLayer<(typeof tails)[number]>({
      id: 'aircraft-tails',
      data: tails,
      getSourcePosition: (t) => t.start,
      getTargetPosition: (t) => t.aircraft.position,
      getColor: (t) => (t.aircraft.icao24 === selectedId ? SELECTED_TAIL : BAND_TAIL[altitudeBand(t.aircraft)]),
      getWidth: 2,
      widthUnits: 'pixels',
      updateTriggers: { getColor: selectedId },
    }),
    dots('aircraft-dots', aircraft.filter((a) => !hasTrack(a)), 5, false),
    planes('aircraft-planes', aircraft.filter(hasTrack), 26, false),
    dots('aircraft-selected-dot', selected.filter((a) => !hasTrack(a)), 7, true),
    planes('aircraft-selected-plane', selected.filter(hasTrack), 34, true),
    new TextLayer<Aircraft>({
      id: 'aircraft-selected-tag',
      data: selected,
      getPosition: (a) => a.position,
      getText: formatDataTag,
      getSize: 12,
      fontFamily: '"JetBrains Mono", ui-monospace, monospace',
      fontWeight: 500,
      getColor: [244, 244, 245],
      getTextAnchor: 'start',
      getAlignmentBaseline: 'center',
      getPixelOffset: [24, -22],
      background: true,
      backgroundPadding: [6, 3],
      getBackgroundColor: [18, 18, 20, 240],
      getBorderColor: MAP_RGB.selection,
      getBorderWidth: 1,
    }),
  ]
  return layers
}

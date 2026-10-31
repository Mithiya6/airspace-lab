import type { Aircraft } from '@common/aircraft.ts'
import type { Layer, PickingInfo } from '@deck.gl/core'
import { IconLayer, ScatterplotLayer } from '@deck.gl/layers'
import { MAP_HEX, MAP_RGB } from '../../map/palette.ts'

export type AircraftHover = { aircraft: Aircraft; x: number; y: number }

type AircraftLayerOptions = {
  selectedId: string | null
  onSelect: (icao24: string) => void
  onHover: (hover: AircraftHover | null) => void
}

const ICON_SIZE = 64
const PLANE_PATH =
  'M32 3C34.2 3 35 7 35 12V24L58 36V40L35 34V48L44 54V57L33.5 55L32 59L30.5 55L20 57V54L29 48V34L6 40V36L29 24V12C29 7 29.8 3 32 3Z'

function planeIcon(id: string, fill: string) {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${ICON_SIZE}" height="${ICON_SIZE}" viewBox="0 0 64 64">` +
    `<path d="${PLANE_PATH}" transform="translate(2 2)" fill="#000" fill-opacity="0.45"/>` +
    `<path d="${PLANE_PATH}" fill="${fill}" stroke="${MAP_HEX.aircraftOutline}" stroke-width="1.5" stroke-linejoin="round"/>` +
    `</svg>`
  return {
    id,
    url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    width: ICON_SIZE,
    height: ICON_SIZE,
    mask: false,
  }
}

const PLANE_ICON = planeIcon('aircraft-plane', MAP_HEX.aircraft)
const SELECTED_PLANE_ICON = planeIcon('aircraft-plane-selected', MAP_HEX.selection)

// Aircraft without a known track are drawn as dots so the map never invents a heading.
export function createAircraftLayers(
  aircraft: readonly Aircraft[],
  { selectedId, onSelect, onHover }: AircraftLayerOptions,
) {
  const hasTrack = (a: Aircraft) => a.trackDeg !== null
  const selected = aircraft.filter((a) => a.icao24 === selectedId)

  const handleClick = ({ object }: PickingInfo<Aircraft>) => {
    if (object) onSelect(object.icao24)
  }
  const handleHover = ({ object, x, y }: PickingInfo<Aircraft>) => {
    onHover(object ? { aircraft: object, x, y } : null)
  }

  const dots = (id: string, data: Aircraft[], color: typeof MAP_RGB.aircraft, radius: number) =>
    new ScatterplotLayer<Aircraft>({
      id,
      data,
      pickable: true,
      getPosition: (a) => a.position,
      getRadius: radius,
      radiusUnits: 'pixels',
      stroked: true,
      getFillColor: color,
      getLineColor: MAP_RGB.aircraftOutline,
      lineWidthUnits: 'pixels',
      getLineWidth: 1.5,
      onClick: handleClick,
      onHover: handleHover,
    })

  const planes = (id: string, data: Aircraft[], icon: typeof PLANE_ICON, size: number) =>
    new IconLayer<Aircraft>({
      id,
      data,
      pickable: true,
      getPosition: (a) => a.position,
      getIcon: () => icon,
      getSize: size,
      sizeUnits: 'pixels',
      // deck.gl rotates counter-clockwise; compass tracks run clockwise from north.
      getAngle: (a) => -(a.trackDeg ?? 0),
      onClick: handleClick,
      onHover: handleHover,
    })

  const layers: Layer[] = [
    dots('aircraft-dots', aircraft.filter((a) => !hasTrack(a)), MAP_RGB.aircraft, 5),
    planes('aircraft-planes', aircraft.filter(hasTrack), PLANE_ICON, 28),
    dots('aircraft-selected-dot', selected.filter((a) => !hasTrack(a)), MAP_RGB.selection, 7),
    planes('aircraft-selected-plane', selected.filter(hasTrack), SELECTED_PLANE_ICON, 34),
  ]
  return layers
}

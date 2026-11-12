import type { Airport } from '@common/airports.ts'
import type { Bounds, LngLat } from '@common/geo.ts'
import type { Layer, PickingInfo } from '@deck.gl/core'
import { IconLayer, ScatterplotLayer, TextLayer } from '@deck.gl/layers'
import { hexToRgb, hexToRgba } from '../../map/palette.ts'
import { airportDeckIcon } from './airportIcons.ts'
import {
  AIRPORT_HEX,
  AIRPORT_HIT_RADIUS_PX,
  AIRPORT_ICON_SIZE_PX,
  AIRPORT_LABEL_HEX,
  AIRPORT_LABEL_MAX_SPAN_DEG,
} from './style.ts'

type AirportLayerOptions = {
  view: Bounds | null
  selectedId?: string | null
  onSelect?: (airportId: string) => void
  pickable?: boolean
}

const LABEL_RGB = hexToRgb(AIRPORT_LABEL_HEX)
const HIT_FILL = hexToRgba(AIRPORT_HEX, 1)

function isInView([lng, lat]: LngLat, [[west, south], [east, north]]: Bounds): boolean {
  return lng >= west && lng <= east && lat >= south && lat <= north
}

function lonSpan(view: Bounds): number {
  return view[1][0] - view[0][0]
}

export function createAirportLayers(
  airports: readonly Airport[],
  { view, selectedId = null, onSelect, pickable = false }: AirportLayerOptions,
): Layer[] {
  const labelled =
    view && lonSpan(view) <= AIRPORT_LABEL_MAX_SPAN_DEG
      ? airports.filter((airport) => isInView(airport.position, view))
      : []

  return [
    new ScatterplotLayer<Airport>({
      id: 'airports-hit',
      data: airports,
      pickable,
      getPosition: (airport) => airport.position,
      getRadius: AIRPORT_HIT_RADIUS_PX,
      radiusUnits: 'pixels',
      stroked: false,
      getFillColor: HIT_FILL,
      onClick: ({ object }: PickingInfo<Airport>) => {
        if (object && onSelect) onSelect(object.id)
      },
    }),
    new IconLayer<Airport>({
      id: 'airports-mark',
      data: airports,
      pickable: false,
      getPosition: (airport) => airport.position,
      getIcon: airportDeckIcon,
      getSize: (airport) => (airport.id === selectedId ? AIRPORT_ICON_SIZE_PX + 4 : AIRPORT_ICON_SIZE_PX),
      sizeUnits: 'pixels',
    }),
    new TextLayer<Airport>({
      id: 'airports-labels',
      data: labelled,
      getPosition: (airport) => airport.position,
      getText: (airport) => airport.ident,
      getSize: 11,
      getPixelOffset: [0, -14],
      fontFamily: '"Public Sans", system-ui, sans-serif',
      characterSet: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
      getColor: LABEL_RGB,
    }),
  ]
}

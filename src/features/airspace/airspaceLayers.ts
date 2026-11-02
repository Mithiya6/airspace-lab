import type { AirspaceZone } from '@common/airspace.ts'
import type { LngLat } from '@common/geo.ts'
import type { Layer, PickingInfo } from '@deck.gl/core'
import { PathStyleExtension, type PathStyleExtensionProps } from '@deck.gl/extensions'
import { PathLayer, SolidPolygonLayer } from '@deck.gl/layers'
import { hexToRgba, MAP_RGB } from '../../map/palette.ts'
import { CLASS_STYLE } from './style.ts'

type Outline = { zone: AirspaceZone; path: LngLat[] }

type AirspaceLayerOptions = {
  selectedId: string | null
  /** The zone drawn on top where the map was clicked, and where: Details lists every zone over that point. */
  onSelect: (zoneId: string, point: LngLat) => void
}

const LINE_WIDTH_PX = 1.5
const SELECTED_WIDTH_PX = 3
// Dash and gap in multiples of the line width: 4 × 1.5 px dashes, 3 × 1.5 px gaps.
const DASH: [number, number] = [4, 3]
const SOLID: [number, number] = [0, 0]

const fillColor = (zone: AirspaceZone) => {
  const { hex, fillAlpha } = CLASS_STYLE[zone.airspaceClass]
  return hexToRgba(hex, Math.round(fillAlpha * 255))
}

const lineColor = (zone: AirspaceZone) => hexToRgba(CLASS_STYLE[zone.airspaceClass].hex, 255)

// Every ring gets an outline, holes included, so a shelf with a cut-out shows both edges.
const outlinesOf = (zones: readonly AirspaceZone[]): Outline[] =>
  zones.flatMap((zone) => zone.polygon.map((path) => ({ zone, path })))

// Draw order matters: these go under the aircraft, so the dashboard lists them first.
export function createAirspaceLayers(zones: readonly AirspaceZone[], { selectedId, onSelect }: AirspaceLayerOptions): Layer[] {
  const selected = zones.filter((z) => z.id === selectedId)

  return [
    new SolidPolygonLayer<AirspaceZone>({
      id: 'airspace-fill',
      data: zones,
      // Picking happens on the fill, so a click anywhere inside a zone selects it. Where zones overlap,
      // deck.gl reports only the one drawn last, so the click's position goes along too.
      pickable: true,
      getPolygon: (zone) => zone.polygon,
      getFillColor: fillColor,
      onClick: ({ object, coordinate }: PickingInfo<AirspaceZone>) => {
        const [lng, lat] = coordinate ?? []
        if (object && lng !== undefined && lat !== undefined) onSelect(object.id, [lng, lat])
      },
    }),
    new PathLayer<Outline, PathStyleExtensionProps<Outline>>({
      id: 'airspace-outline',
      data: outlinesOf(zones),
      getPath: (o) => o.path,
      getColor: (o) => lineColor(o.zone),
      getWidth: LINE_WIDTH_PX,
      widthUnits: 'pixels',
      getDashArray: (o) => (CLASS_STYLE[o.zone.airspaceClass].dashed ? DASH : SOLID),
      dashJustified: true,
      extensions: [new PathStyleExtension({ dash: true })],
    }),
    // Solid and thicker in the selection colour: the selected zone stands out by width as well as colour.
    new PathLayer<Outline>({
      id: 'airspace-selected-outline',
      data: outlinesOf(selected),
      getPath: (o) => o.path,
      getColor: MAP_RGB.selection,
      getWidth: SELECTED_WIDTH_PX,
      widthUnits: 'pixels',
    }),
  ]
}

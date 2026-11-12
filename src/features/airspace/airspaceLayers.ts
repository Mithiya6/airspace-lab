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
  onSelect: (zoneId: string, point: LngLat) => void
  pickable?: boolean
}

const LINE_WIDTH_PX = 1.5
const SELECTED_WIDTH_PX = 3
const DASH: [number, number] = [4, 3]
const SOLID: [number, number] = [0, 0]

const fillColor = (zone: AirspaceZone) => {
  const { hex, fillAlpha } = CLASS_STYLE[zone.airspaceClass]
  return hexToRgba(hex, Math.round(fillAlpha * 255))
}

const lineColor = (zone: AirspaceZone) => hexToRgba(CLASS_STYLE[zone.airspaceClass].hex, 255)

const outlinesOf = (zones: readonly AirspaceZone[]): Outline[] =>
  zones.flatMap((zone) => zone.polygon.map((path) => ({ zone, path })))

export function createAirspaceLayers(
  zones: readonly AirspaceZone[],
  { selectedId, onSelect, pickable = true }: AirspaceLayerOptions,
): Layer[] {
  const selected = zones.filter((z) => z.id === selectedId)

  const layers: Layer[] = [
    new SolidPolygonLayer<AirspaceZone>({
      id: 'airspace-fill',
      data: zones,
      pickable,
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
  ]
  // deck.gl compiles shaders even for an empty layer, so the selection outline exists only with a selection.
  if (selected.length === 0) return layers

  layers.push(
    new PathLayer<Outline>({
      id: 'airspace-selected-outline',
      data: outlinesOf(selected),
      getPath: (o) => o.path,
      getColor: MAP_RGB.selection,
      getWidth: SELECTED_WIDTH_PX,
      widthUnits: 'pixels',
    }),
  )
  return layers
}

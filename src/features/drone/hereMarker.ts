import type { LngLat } from '@common/geo.ts'
import { NEAR_RADIUS_M } from '@common/trafficNear.ts'
import type { Layer } from '@deck.gl/core'
import { ScatterplotLayer } from '@deck.gl/layers'
import { hexToRgba, MAP_HEX, MAP_RGB } from '../../map/palette.ts'

export function createHereMarker(point: LngLat | null): Layer[] {
  if (!point) return []
  return [
    // The area searched for nearby manned traffic, faint so it never competes with the point itself.
    new ScatterplotLayer<LngLat>({
      id: 'drone-here-radius',
      data: [point],
      getPosition: (p) => p,
      getRadius: NEAR_RADIUS_M,
      radiusUnits: 'meters',
      stroked: true,
      filled: true,
      getFillColor: hexToRgba(MAP_HEX.selection, 14),
      getLineColor: hexToRgba(MAP_HEX.selection, 110),
      getLineWidth: 1,
      lineWidthUnits: 'pixels',
    }),
    new ScatterplotLayer<LngLat>({
      id: 'drone-here',
      data: [point],
      getPosition: (p) => p,
      getRadius: 8,
      radiusUnits: 'pixels',
      stroked: true,
      filled: false,
      getLineColor: MAP_RGB.selection,
      getLineWidth: 2.5,
      lineWidthUnits: 'pixels',
    }),
  ]
}

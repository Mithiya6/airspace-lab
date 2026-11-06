import type { LngLat } from '@common/geo.ts'
import type { Layer } from '@deck.gl/core'
import { ScatterplotLayer } from '@deck.gl/layers'
import { MAP_RGB } from '../../map/palette.ts'

export function createHereMarker(point: LngLat | null): Layer[] {
  if (!point) return []
  return [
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

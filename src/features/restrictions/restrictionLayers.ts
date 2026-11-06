import type { LngLat } from '@common/geo.ts'
import type { Restriction } from '@common/restrictions.ts'
import type { Layer } from '@deck.gl/core'
import {
  FillStyleExtension,
  type FillStyleExtensionProps,
  PathStyleExtension,
  type PathStyleExtensionProps,
} from '@deck.gl/extensions'
import { PathLayer, SolidPolygonLayer } from '@deck.gl/layers'
import { hexToRgba } from '../../map/palette.ts'
import { ringsOf } from './geometry.ts'
import { KIND_STYLE, RESTRICTION_HEX } from './style.ts'

type Shape = { restriction: Restriction; rings: LngLat[][] }
type Outline = { restriction: Restriction; path: LngLat[] }

// Dash and gap in multiples of the line width, as for Class D.
const DASH: [number, number] = [4, 3]
const SOLID: [number, number] = [0, 0]
// Drawn on the GPU at a fixed screen size: 45° lines, 1.5 px wide, 6 px apart at every zoom.
const HATCH_MAPPING = { hatch: { type: 'hatch', angle: 45, strokeWidth: 1.5, gap: 6 } } as const

const LINE_COLOR = hexToRgba(RESTRICTION_HEX, 255)
const fillColor = ({ restriction }: Shape) => hexToRgba(RESTRICTION_HEX, Math.round(KIND_STYLE[restriction.kind].fillAlpha * 255))

/** Not pickable: a click still reaches the airspace and the map below. */
export function createRestrictionLayers(restrictions: readonly Restriction[]): Layer[] {
  const shapes: Shape[] = restrictions.map((restriction) => ({ restriction, rings: ringsOf(restriction) }))
  const outlines: Outline[] = shapes.flatMap(({ restriction, rings }) => rings.map((path) => ({ restriction, path })))
  const filled = shapes.filter(({ restriction }) => {
    const style = KIND_STYLE[restriction.kind]
    return style.fillAlpha > 0 && !style.hatched
  })
  const hatched = shapes.filter(({ restriction }) => KIND_STYLE[restriction.kind].hatched)

  return [
    new SolidPolygonLayer<Shape>({
      id: 'restriction-fill',
      data: filled,
      getPolygon: (s) => s.rings,
      getFillColor: fillColor,
    }),
    new SolidPolygonLayer<Shape, FillStyleExtensionProps<Shape>>({
      id: 'restriction-hatch',
      data: hatched,
      getPolygon: (s) => s.rings,
      // With a mask, the pattern only cuts the fill colour into lines, so the hatching stays one hue.
      getFillColor: fillColor,
      fillPatternMapping: HATCH_MAPPING,
      getFillPattern: () => 'hatch',
      fillPatternMask: true,
      fillPatternSizeUnits: 'pixels',
      extensions: [new FillStyleExtension({ pattern: true, proceduralPattern: true })],
    }),
    new PathLayer<Outline, PathStyleExtensionProps<Outline>>({
      id: 'restriction-outline',
      data: outlines,
      getPath: (o) => o.path,
      getColor: LINE_COLOR,
      getWidth: (o) => KIND_STYLE[o.restriction.kind].lineWidthPx,
      widthUnits: 'pixels',
      getDashArray: (o) => (KIND_STYLE[o.restriction.kind].dashed ? DASH : SOLID),
      dashJustified: true,
      extensions: [new PathStyleExtension({ dash: true })],
    }),
  ]
}

import type { Restriction } from '@common/restrictions.ts'
import type { PathStyleExtensionProps } from '@deck.gl/extensions'
import { PathLayer, SolidPolygonLayer } from '@deck.gl/layers'
import { describe, expect, it } from 'vitest'
import { createRestrictionLayers } from './restrictionLayers.ts'

const square: [number, number][] = [
  [-121.52, 37.65],
  [-121.51, 37.65],
  [-121.51, 37.66],
  [-121.52, 37.65],
]

const common: Pick<Restriction, 'floor' | 'ceiling' | 'geometry'> = {
  floor: { reference: 'SFC' },
  ceiling: { reference: 'AGL', altitudeM: 914.4, inclusive: true },
  geometry: { type: 'polygon', polygon: [square] },
}

const stadium: Restriction = {
  ...common,
  id: 'stadium-oracle',
  kind: 'stadium',
  name: 'Oracle Park',
  schedule: { type: 'event' },
  geometry: { type: 'circle', center: [-122.3897, 37.7784], radiusM: 5556 },
}
const sua: Restriction = { ...common, id: 'sua-r2531', kind: 'sua', suaType: 'R', name: 'R-2531', schedule: { type: 'part-time', text: null } }
const tfr: Restriction = {
  ...common,
  id: 'tfr-6/2547-1759',
  kind: 'tfr',
  notamId: '6/2547',
  name: 'Beale AFB',
  schedule: { type: 'window', periods: [{ from: null, to: null, daily: null }] },
}

type Outline = { restriction: Restriction; path: [number, number][] }

function layers(restrictions: Restriction[]) {
  const all = createRestrictionLayers(restrictions)
  const polygons = (id: string) =>
    all.find((l): l is SolidPolygonLayer<{ restriction: Restriction }> => l.id === id && l instanceof SolidPolygonLayer)
  const fill = polygons('restriction-fill')
  const hatch = polygons('restriction-hatch')
  const outline = all.find(
    (l): l is PathLayer<Outline, PathStyleExtensionProps<Outline>> => l.id === 'restriction-outline' && l instanceof PathLayer,
  )
  if (!fill || !hatch || !outline) throw new Error('expected fill, hatch and outline layers')
  const outlines = Array.isArray(outline.props.data) ? outline.props.data : []
  return { all, fill, hatch, outline, outlines }
}

describe('createRestrictionLayers', () => {
  it('hatches TFRs only, and gives charted areas a faint fill but not event-only stadiums', () => {
    const { fill, hatch } = layers([stadium, sua, tfr])

    expect(hatch.props.data).toEqual([expect.objectContaining({ restriction: tfr })])
    expect(fill.props.data).toEqual([expect.objectContaining({ restriction: sua })])
  })

  it('dashes stadium circles, so they differ from other restrictions by more than colour', () => {
    const { outline } = layers([stadium, sua])
    const dash = outline.props.getDashArray
    if (typeof dash !== 'function') throw new Error('getDashArray should be an accessor')
    const info = { index: 0, data: [], target: [] }

    expect(dash({ restriction: stadium, path: [] }, info)).toEqual([4, 3])
    expect(dash({ restriction: sua, path: [] }, info)).toEqual([0, 0])
  })

  it('draws a stadium as a closed circle outline', () => {
    const [circle] = layers([stadium]).outlines

    expect(circle?.path).toHaveLength(65)
    expect(circle?.path.at(-1)).toEqual(circle?.path[0])
  })

  it('takes no clicks, so they still reach airspace and the map', () => {
    expect(layers([stadium, sua, tfr]).all.some((l) => l.props.pickable)).toBe(false)
  })
})

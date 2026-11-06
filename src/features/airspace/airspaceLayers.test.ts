import type { AirspaceZone } from '@common/airspace.ts'
import type { PathStyleExtensionProps } from '@deck.gl/extensions'
import { PathLayer, SolidPolygonLayer } from '@deck.gl/layers'
import { describe, expect, it, vi } from 'vitest'
import { createAirspaceLayers } from './airspaceLayers.ts'

const outline: [number, number][] = [
  [-122.4, 37.6],
  [-122.3, 37.6],
  [-122.3, 37.7],
  [-122.4, 37.6],
]
const hole: [number, number][] = [
  [-122.36, 37.62],
  [-122.34, 37.62],
  [-122.34, 37.64],
  [-122.36, 37.62],
]

type Outline = { zone: AirspaceZone }

function zone(airspaceClass: AirspaceZone['airspaceClass'], polygon = [outline]): AirspaceZone {
  return {
    id: airspaceClass,
    ident: 'TST',
    name: `TEST CLASS ${airspaceClass}`,
    airspaceClass,
    floor: { altitudeM: 0, reference: 'SFC' },
    ceiling: { altitudeM: 1000, reference: 'MSL', inclusive: true },
    hours: 'continuous',
    polygon,
  }
}

function layers(zones: AirspaceZone[], selectedId: string | null = null) {
  const all = createAirspaceLayers(zones, { selectedId, onSelect: vi.fn() })
  const fill = all.find((l): l is SolidPolygonLayer<AirspaceZone> => l instanceof SolidPolygonLayer)
  const line = all.find(
    (l): l is PathLayer<Outline, PathStyleExtensionProps<Outline>> => l.id === 'airspace-outline' && l instanceof PathLayer,
  )
  const selected = all.find((l) => l.id === 'airspace-selected-outline')
  if (!fill || !line || !selected) throw new Error('expected fill, outline and selected-outline layers')
  return { fill, line, selected }
}

describe('createAirspaceLayers', () => {
  it('draws one outline per ring, holes included', () => {
    const { line } = layers([zone('B', [outline, hole]), zone('D')])
    expect(line.props.data).toHaveLength(3)
  })

  it('dashes Class D only, since C and D share a colour', () => {
    const { line } = layers([])
    const dash = line.props.getDashArray
    if (typeof dash !== 'function') throw new Error('getDashArray should be an accessor')
    const info = { index: 0, data: [], target: [] }

    expect(dash({ zone: zone('D') }, info)).toEqual([4, 3])
    expect(dash({ zone: zone('C') }, info)).toEqual([0, 0])
    expect(dash({ zone: zone('B') }, info)).toEqual([0, 0])
  })

  it('draws the selection outline only around the selected zone', () => {
    expect(layers([zone('B'), zone('D')], 'D').selected.props.data).toEqual([{ zone: zone('D'), path: outline }])
    expect(layers([zone('B'), zone('D')], null).selected.props.data).toEqual([])
  })

  it('fills with a faint tint of the class colour', () => {
    const { fill } = layers([])
    const color = fill.props.getFillColor
    if (typeof color !== 'function') throw new Error('getFillColor should be an accessor')

    expect(color(zone('B'), { index: 0, data: [], target: [] })).toEqual([96, 165, 250, 15])
  })

  it('can stop taking clicks, so they reach the map below', () => {
    const all = createAirspaceLayers([zone('B')], { selectedId: null, onSelect: vi.fn(), pickable: false })
    expect(all.some((l) => l.props.pickable)).toBe(false)
  })
})

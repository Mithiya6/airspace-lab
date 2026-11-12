import type { Airport } from '@common/airports.ts'
import type { Bounds } from '@common/geo.ts'
import { IconLayer, ScatterplotLayer, TextLayer } from '@deck.gl/layers'
import { describe, expect, it, vi } from 'vitest'
import { airportDeckIcon } from './airportIcons.ts'
import { createAirportLayers } from './airportLayers.ts'
import { AIRPORT_HIT_RADIUS_PX, AIRPORT_ICON_SIZE_PX, AIRPORT_LABEL_MAX_SPAN_DEG } from './style.ts'

const sfo: Airport = {
  id: 'SFO',
  ident: 'SFO',
  icao: 'KSFO',
  name: 'San Francisco Intl',
  kind: 'airport',
  privateUse: false,
  military: false,
  operational: true,
  position: [-122.37543, 37.61881],
  elevationM: 3.99,
  city: 'SAN FRANCISCO',
}

const jmc: Airport = {
  id: 'JMC',
  ident: 'JMC',
  icao: 'KJMC',
  name: 'Commodore Center',
  kind: 'heliport',
  privateUse: true,
  military: false,
  operational: true,
  position: [-122.512891, 37.878561],
  elevationM: 0.61,
  city: 'SAUSALITO',
}

const seaplane: Airport = {
  ...sfo,
  id: '0Q4',
  ident: '0Q4',
  icao: null,
  name: 'Kayak Bay',
  kind: 'seaplane',
  position: [-122.4, 37.9],
}

const closed: Airport = { ...sfo, id: 'CLOSED', ident: 'XXX', operational: false }

const REGION: Bounds = [
  [-123.2, 36.9],
  [-121.4, 38.4],
]
const ZOOMED: Bounds = [
  [-122.45, 37.55],
  [-122.3, 37.7],
]

function layers(airports: readonly Airport[], view: Bounds | null, pickable = false) {
  const all = createAirportLayers(airports, { view, pickable, onSelect: vi.fn() })
  const hit = all.find((layer): layer is ScatterplotLayer<Airport> => layer.id === 'airports-hit')
  const mark = all.find((layer): layer is IconLayer<Airport> => layer.id === 'airports-mark')
  const labels = all.find((layer): layer is TextLayer<Airport> => layer.id === 'airports-labels')
  if (!hit || !mark || !labels) throw new Error('expected hit, mark and label layers')
  return { hit, mark, labels }
}

describe('airportDeckIcon', () => {
  it('uses a different icon atlas id for each kind and dims closed airfields', () => {
    expect(airportDeckIcon(sfo).id).toBe('airport-cross-1')
    expect(airportDeckIcon(jmc).id).toBe('airport-heliport-1')
    expect(airportDeckIcon(seaplane).id).toBe('airport-seaplane-1')
    expect(airportDeckIcon(closed).id).toBe('airport-cross-0.55')
  })
})

describe('createAirportLayers', () => {
  it('keeps a larger invisible hit target under the kind icons', () => {
    const { hit, mark } = layers([sfo, jmc], REGION)

    expect(hit.props.getRadius).toBe(AIRPORT_HIT_RADIUS_PX)
    expect(mark.props.pickable).toBe(false)
    expect(mark.props.data).toEqual([sfo, jmc])
    expect(AIRPORT_HIT_RADIUS_PX).toBeGreaterThan(AIRPORT_ICON_SIZE_PX / 2)
  })

  it('is not pickable until a click handler is wired', () => {
    expect(layers([sfo], REGION, false).hit.props.pickable).toBe(false)
    expect(layers([sfo], REGION, true).hit.props.pickable).toBe(true)
  })

  it('writes no idents at region zoom', () => {
    expect(layers([sfo, jmc], REGION).labels.props.data).toEqual([])
    expect(layers([sfo, jmc], null).labels.props.data).toEqual([])
    expect(REGION[1][0] - REGION[0][0]).toBeGreaterThan(AIRPORT_LABEL_MAX_SPAN_DEG)
  })

  it('writes idents only for airfields in view once zoomed in', () => {
    expect(ZOOMED[1][0] - ZOOMED[0][0]).toBeLessThanOrEqual(AIRPORT_LABEL_MAX_SPAN_DEG)
    expect(layers([sfo, jmc], ZOOMED).labels.props.data).toEqual([sfo])
  })
})

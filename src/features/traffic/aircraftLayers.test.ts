import type { Aircraft } from '@common/aircraft.ts'
import { describe, expect, it, vi } from 'vitest'
import { createAircraftLayers, tailStart } from './aircraftLayers.ts'

const base: Aircraft = {
  icao24: 'a36659',
  callsign: 'UPS948',
  onGround: false,
  position: [-122.21, 37.69],
  registration: 'N318UP',
  altitudeM: 200,
  typeCode: 'B763',
  groundSpeedMps: 100,
  trackDeg: 0,
  verticalRateMps: 0,
}

describe('tailStart', () => {
  it('points the tail opposite to the direction of travel', () => {
    const north = tailStart({ ...base, trackDeg: 0 })
    const east = tailStart({ ...base, trackDeg: 90 })

    expect(north?.[1]).toBeLessThan(base.position[1])
    expect(north?.[0]).toBeCloseTo(base.position[0])
    expect(east?.[0]).toBeLessThan(base.position[0])
    expect(east?.[1]).toBeCloseTo(base.position[1])
  })

  it('is two minutes of travel long', () => {
    const start = tailStart(base)
    const metres = (base.position[1] - (start?.[1] ?? 0)) * 111_320
    expect(metres).toBeCloseTo(100 * 120, -1)
  })

  it('has no tail without a track or while not moving', () => {
    expect(tailStart({ ...base, trackDeg: null })).toBeNull()
    expect(tailStart({ ...base, groundSpeedMps: 0 })).toBeNull()
  })
})

describe('createAircraftLayers', () => {
  it('adds a data tag only for the selected aircraft', () => {
    const options = { onSelect: vi.fn(), onHover: vi.fn() }
    const tag = (selectedId: string | null) =>
      createAircraftLayers([base], { ...options, selectedId }).find((l) => l.id === 'aircraft-selected-tag')

    expect(tag(null)).toBeUndefined()
    expect(tag('a36659')?.props.data).toEqual([base])
  })

  it('leaves out every selection layer when nothing is selected', () => {
    const ids = createAircraftLayers([base], { selectedId: null, onSelect: vi.fn(), onHover: vi.fn() }).map((l) => l.id)
    expect(ids).toEqual(['aircraft-tails', 'aircraft-dots', 'aircraft-planes'])
  })

  it('can stop taking clicks, so they reach the map below', () => {
    const layers = createAircraftLayers([base], { selectedId: null, onSelect: vi.fn(), onHover: vi.fn(), pickable: false })
    expect(layers.some((l) => l.props.pickable)).toBe(false)
  })
})

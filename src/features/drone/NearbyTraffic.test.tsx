import type { Aircraft } from '@common/aircraft.ts'
import type { LngLat } from '@common/geo.ts'
import { feetToMetres } from '@common/units.ts'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { NearbyTraffic } from './NearbyTraffic.tsx'

const POINT: LngLat = [-122.39, 37.62]
const groundAtSeaLevel = { status: 'ready', data: 0 } as const

function plane(icao24: string, callsign: string, nmNorth: number, altitudeFt: number, rateMps: number): Aircraft {
  return {
    icao24,
    callsign,
    onGround: false,
    position: [POINT[0], POINT[1] + nmNorth / 60],
    registration: null,
    altitudeM: feetToMetres(altitudeFt),
    typeCode: null,
    groundSpeedMps: null,
    trackDeg: null,
    verticalRateMps: rateMps,
  }
}

describe('NearbyTraffic', () => {
  it('lists low aircraft nearby with distance, direction, trend and height', () => {
    const traffic = { status: 'ready', data: [plane('a00001', 'SKW12', 1.2, 800, -4)] } as const
    render(<NearbyTraffic point={POINT} traffic={traffic} ground={groundAtSeaLevel} />)

    expect(screen.getByText('1 aircraft within 2.0 NM')).toBeInTheDocument()
    expect(screen.getByText('SKW12')).toBeInTheDocument()
    expect(screen.getByText('1.2 NM N · descending')).toBeInTheDocument()
    expect(screen.getByText('~800 ft above ground')).toBeInTheDocument()
  })

  it('says so when nothing low is nearby, and names what ADS-B cannot show', () => {
    const traffic = { status: 'ready', data: [plane('a00002', 'UAL1', 1, 9000, 0)] } as const
    render(<NearbyTraffic point={POINT} traffic={traffic} ground={groundAtSeaLevel} />)

    expect(screen.getByText('None seen right now.')).toBeInTheDocument()
    expect(screen.getByText(/Other drones, and aircraft without ADS-B, are not shown/)).toBeInTheDocument()
  })

  it('never reads a failed traffic feed as an empty sky', () => {
    render(<NearbyTraffic point={POINT} traffic={{ status: 'error' }} ground={groundAtSeaLevel} />)

    expect(screen.getByText('Live traffic unavailable, so nearby aircraft are not known.')).toBeInTheDocument()
    expect(screen.queryByText('None seen right now.')).not.toBeInTheDocument()
  })

  it('falls back to heights above sea level when the ground height failed', () => {
    const traffic = { status: 'ready', data: [plane('a00003', 'N123', 0.5, 600, 0)] } as const
    render(<NearbyTraffic point={POINT} traffic={traffic} ground={{ status: 'error' }} />)

    expect(screen.getByText('~600 ft MSL')).toBeInTheDocument()
  })
})

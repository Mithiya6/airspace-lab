import type { LngLat } from '@common/geo.ts'
import { feetToMetres } from '@common/units.ts'
import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../../test/msw/server.ts'
import { renderWithQuery } from '../../test/render.tsx'
import { AircraftAirspace } from './AircraftAirspace.tsx'

const OVER_HAYWARD: LngLat = [-122.07, 37.66]

const airborne = (feet: number) => ({ position: OVER_HAYWARD, altitudeM: feetToMetres(feet), onGround: false })

describe('AircraftAirspace', () => {
  it('names the zone an aircraft is in, and says the answer is approximate', async () => {
    renderWithQuery(<AircraftAirspace position={airborne(1000)} />)

    expect(await screen.findByText('HWD Class D')).toBeInTheDocument()
    expect(screen.getByText(/Approximate: aircraft report pressure altitude/)).toBeInTheDocument()
  })

  it('names the QNH station when a correction is available', async () => {
    renderWithQuery(
      <AircraftAirspace position={airborne(1000)} altimeter={{ altimeterPa: 102_180, icao: 'KSFO' }} />,
    )

    expect(await screen.findByText('HWD Class D')).toBeInTheDocument()
    expect(screen.getByText('MSL (QNH from KSFO).')).toBeInTheDocument()
  })

  it('omits the altitude footnote when the aircraft is on the ground', async () => {
    renderWithQuery(
      <AircraftAirspace
        position={{ position: OVER_HAYWARD, altitudeM: feetToMetres(10), onGround: true }}
        altimeter={{ altimeterPa: 102_180, icao: 'KSFO' }}
      />,
    )

    expect(await screen.findByText('HWD Class D')).toBeInTheDocument()
    expect(screen.queryByText(/QNH from KSFO/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Approximate: aircraft report pressure altitude/)).not.toBeInTheDocument()
  })

  it('says outside when the aircraft is above the ceiling', async () => {
    renderWithQuery(<AircraftAirspace position={airborne(2000)} />)

    expect(await screen.findByText('Outside Class B, C and D')).toBeInTheDocument()
  })

  it('says unavailable when airspace could not load', async () => {
    server.use(http.get('*/api/airspace', () => new HttpResponse(null, { status: 502 })))
    renderWithQuery(<AircraftAirspace position={airborne(1000)} />)

    expect(await screen.findByText('Unavailable')).toBeInTheDocument()
  })
})

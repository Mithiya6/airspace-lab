import type { LngLat } from '@common/geo.ts'
import { feetToMetres } from '@common/units.ts'
import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../../test/msw/server.ts'
import { renderWithQuery } from '../../test/render.tsx'
import { AircraftAirspace } from './AircraftAirspace.tsx'

// Inside the Hayward Class D served by the default MSW handler (surface to just below 1,500 ft).
const OVER_HAYWARD: LngLat = [-122.07, 37.66]

const airborne = (feet: number) => ({ position: OVER_HAYWARD, altitudeM: feetToMetres(feet), onGround: false })

describe('AircraftAirspace', () => {
  it('names the zone an aircraft is in, and says the answer is approximate', async () => {
    renderWithQuery(<AircraftAirspace position={airborne(1000)} />)

    expect(await screen.findByText('HWD Class D')).toBeInTheDocument()
    expect(screen.getByText(/Approximate: aircraft report pressure altitude/)).toBeInTheDocument()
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

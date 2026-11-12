import type { Aircraft, TrafficSnapshot } from '@common/aircraft.ts'
import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { server } from '../../test/msw/server.ts'
import { renderWithQuery } from '../../test/render.tsx'
import { AircraftDetails } from './AircraftDetails.tsx'
import { useAircraftSelection } from './selectionStore.ts'

const helicopter: Aircraft = {
  icao24: 'ac1b77',
  callsign: 'N911CM',
  onGround: false,
  position: [-122.14, 37.42],
  registration: 'N911CM',
  altitudeM: 274.32,
  typeCode: 'EC35',
  groundSpeedMps: 60.7,
  trackDeg: 210,
  verticalRateMps: null,
}

function serve(aircraft: Aircraft[]) {
  server.use(
    http.get('*/api/traffic', () =>
      HttpResponse.json<TrafficSnapshot>({ time: '2026-01-01T00:00:00.000Z', source: 'fixture', aircraft }),
    ),
  )
}

describe('AircraftDetails', () => {
  beforeEach(() => useAircraftSelection.setState({ selectedId: 'ac1b77' }))

  it('shows identity, the altitude/speed/track strip and the remaining facts', async () => {
    serve([helicopter])
    renderWithQuery(<AircraftDetails />)

    expect(await screen.findByText('EC35')).toBeInTheDocument()
    const strip = screen.getAllByRole('definition')
    expect(strip.map((d) => d.textContent)).toEqual(['900 ft', '118 kt', '210°', '—', 'Below 1,000 ft', '37.4200, -122.1400'])
    expect(strip[3]?.firstElementChild).toHaveClass('text-fg-muted')
  })

  it('shows pressure and MSL when QNH moves the altitude by more than 50 ft', async () => {
    serve([helicopter])
    renderWithQuery(<AircraftDetails altimeter={{ altimeterPa: 102_180, icao: 'KSFO' }} />)

    expect(await screen.findByText('1,131 ft MSL')).toBeInTheDocument()
    expect(screen.getByText('900 ft pressure')).toBeInTheDocument()
  })

  it('says so when the selected aircraft has left the data', async () => {
    serve([])
    renderWithQuery(<AircraftDetails />)

    expect(await screen.findByText('This aircraft is no longer being tracked.')).toBeInTheDocument()
  })
})

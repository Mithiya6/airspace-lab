import type { Aircraft, TrafficSnapshot } from '@common/aircraft.ts'
import { fireEvent, screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { server } from '../../test/msw/server.ts'
import { renderWithQuery } from '../../test/render.tsx'
import { AircraftList } from './AircraftList.tsx'
import { useAircraftSelection } from './selectionStore.ts'

const base: Aircraft = {
  icao24: 'a36659',
  callsign: 'UPS948',
  onGround: false,
  position: [-122.21, 37.69],
  registration: 'N318UP',
  altitudeM: 304.8,
  typeCode: 'B763',
  groundSpeedMps: 68.3,
  trackDeg: 309.8,
  verticalRateMps: -2.9,
}

function serveAircraft(aircraft: Aircraft[]) {
  server.use(
    http.get('*/api/traffic', () =>
      HttpResponse.json<TrafficSnapshot>({ time: '2026-01-01T00:00:00.000Z', source: 'fixture', aircraft }),
    ),
  )
}

describe('AircraftList', () => {
  beforeEach(() => {
    useAircraftSelection.setState({ selectedId: null })
    serveAircraft([
      base,
      { ...base, icao24: 'a5cdb3', callsign: 'DAL8', typeCode: 'A359' },
      { ...base, icao24: 'abc123', callsign: null, registration: 'N473QX', onGround: true, altitudeM: null },
    ])
  })

  it('lists aircraft with a callsign first, then by name, with altitude and type', async () => {
    renderWithQuery(<AircraftList />)

    const list = await screen.findByRole('list', { name: 'Aircraft' })
    const buttons = within(list).getAllByRole('button')
    expect(buttons.map((b) => b.textContent)).toEqual([
      'DAL81,000 ftA359',
      'UPS9481,000 ftB763',
      'N473QXOn groundB763',
    ])
    expect(screen.getByText('3 aircraft')).toBeInTheDocument()
  })

  it('filters by callsign, registration or type', async () => {
    renderWithQuery(<AircraftList />)
    await screen.findByRole('list', { name: 'Aircraft' })

    fireEvent.change(screen.getByRole('searchbox', { name: /search/i }), { target: { value: 'a359' } })
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['DAL81,000 ftA359'])
    expect(screen.getByText('1 of 3 aircraft')).toBeInTheDocument()

    fireEvent.change(screen.getByRole('searchbox', { name: /search/i }), { target: { value: 'zzz' } })
    expect(screen.getByText(/No aircraft match/)).toBeInTheDocument()
  })

  it('selects an aircraft and marks it as current', async () => {
    renderWithQuery(<AircraftList />)
    const button = await screen.findByRole('button', { name: /UPS948/ })

    fireEvent.click(button)
    expect(useAircraftSelection.getState().selectedId).toBe('a36659')
    expect(button).toHaveAttribute('aria-current', 'true')
  })
})

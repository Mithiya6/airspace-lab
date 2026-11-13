import type { Aircraft, TrafficSnapshot } from '@common/aircraft.ts'
import type { Bounds } from '@common/geo.ts'
import { feetToMetres, hectopascalsToPa } from '@common/units.ts'
import { fireEvent, screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { server } from '../../test/msw/server.ts'
import { renderWithQuery } from '../../test/render.tsx'
import { TrafficSummary } from './TrafficSummary.tsx'
import { useAircraftSelection } from './selectionStore.ts'

const base: Aircraft = {
  icao24: 'a00000',
  callsign: 'BASE1',
  onGround: false,
  position: [-122.2, 37.6],
  registration: null,
  altitudeM: feetToMetres(12000),
  typeCode: 'A320',
  groundSpeedMps: 120,
  trackDeg: 90,
  verticalRateMps: 0,
}

const at = (id: string, callsign: string, feet: number, extra: Partial<Aircraft> = {}): Aircraft => ({
  ...base,
  icao24: id,
  callsign,
  altitudeM: feetToMetres(feet),
  ...extra,
})

const BAY_VIEW: Bounds = [
  [-122.6, 37.3],
  [-121.8, 37.9],
]

function serve(aircraft: Aircraft[]) {
  server.use(
    http.get('*/api/traffic', () =>
      HttpResponse.json<TrafficSnapshot>({ time: '2026-01-01T00:00:00.000Z', source: 'fixture', aircraft }),
    ),
  )
}

const counts = () => screen.getAllByRole('definition').map((d) => d.textContent)

describe('TrafficSummary', () => {
  beforeEach(() => useAircraftSelection.setState({ selectedId: null }))

  it('counts only aircraft inside the visible map area', async () => {
    serve([
      at('a10001', 'HIGH1', 12000),
      at('a10002', 'LOW1', 900, { verticalRateMps: -3 }),
      at('a10003', 'GND1', 0, { onGround: true, altitudeM: null }),
      at('a10004', 'AWAY1', 500, { position: [-120, 36] }),
    ])
    renderWithQuery(<TrafficSummary view={BAY_VIEW} />)

    await screen.findByRole('heading', { name: 'Watch' })
    expect(counts()).toEqual(['3', '2', '1'])
    expect(screen.getByText(/^Updated \d{2}:\d{2}:\d{2}\. Positions older than 60 s are dropped\.$/)).toBeInTheDocument()
    expect(screen.queryByText('AWAY1')).not.toBeInTheDocument()
  })

  it('lists low aircraft lowest first, with type and climb trend, and selects on click', async () => {
    serve([at('a10002', 'LOW900', 900, { verticalRateMps: -3 }), at('a10005', 'LOW300', 300, { verticalRateMps: 2 })])
    renderWithQuery(<TrafficSummary view={null} />)

    const list = await screen.findByRole('list')
    const rows = within(list).getAllByRole('button')
    expect(rows.map((r) => r.textContent)).toEqual(['LOW300A320 · climbing300 ft', 'LOW900A320 · descending900 ft'])

    fireEvent.click(rows[1] ?? list)
    expect(useAircraftSelection.getState().selectedId).toBe('a10002')
  })

  it('adds a reason from the dashboard to a watched aircraft', async () => {
    serve([at('a10002', 'LOW900', 900, { verticalRateMps: -3 }), at('a10005', 'LOW300', 300, { verticalRateMps: 2 })])
    const reasonFor = (a: Aircraft) => (a.callsign === 'LOW300' ? 'in OAK Class C' : null)
    renderWithQuery(<TrafficSummary view={null} reasonFor={reasonFor} />)

    const rows = within(await screen.findByRole('list')).getAllByRole('button')
    expect(rows.map((r) => r.textContent)).toEqual([
      'LOW300A320 · climbing · in OAK Class C300 ft',
      'LOW900A320 · descending900 ft',
    ])
  })

  it('caps the list at five and says how many more there are', async () => {
    serve(Array.from({ length: 7 }, (_, i) => at(`b1000${i}`, `LOW${i}`, 100 + i * 100)))
    renderWithQuery(<TrafficSummary view={null} />)

    const list = await screen.findByRole('list')
    expect(within(list).getAllByRole('button')).toHaveLength(5)
    expect(screen.getByText(/more\. Zoom in/)).toHaveTextContent('and 2 more. Zoom in to narrow the view.')
  })

  it('counts an airborne aircraft with no altitude apart and says so', async () => {
    serve([at('a10001', 'HIGH1', 12000), at('a10006', 'NOALT', 0, { altitudeM: null }), at('a10003', 'GND1', 0, { onGround: true })])
    renderWithQuery(<TrafficSummary view={null} />)

    await screen.findByRole('heading', { name: 'Watch' })
    expect(counts()).toEqual(['3', '1', '1'])
    expect(screen.getByText(/1 airborne with no altitude reported/)).toBeInTheDocument()
  })

  it('says the low count is ADS-B above sea level, not a drone feed', async () => {
    serve([at('a10002', 'LOW900', 900)])
    renderWithQuery(<TrafficSummary view={null} />)

    expect(await screen.findByText(/aircraft below 1,000 ft MSL/)).toBeInTheDocument()
    expect(screen.getByText(/Small drones don't broadcast it/)).toBeInTheDocument()
    expect(screen.queryByText(/where drones fly/)).not.toBeInTheDocument()
  })

  it('drops an aircraft whose QNH-corrected height is no longer below 1,000 ft MSL', async () => {
    serve([at('a10007', 'STILL', 400), at('a10008', 'LIFTED', 950)])
    renderWithQuery(
      <TrafficSummary view={null} altimeter={{ altimeterPa: hectopascalsToPa(1022), icao: 'KSFO' }} />,
    )

    const list = await screen.findByRole('list')
    expect(within(list).getByRole('button', { name: /STILL/ })).toHaveTextContent('636 ft')
    expect(within(list).queryByText('LIFTED')).not.toBeInTheDocument()
  })

  it('keeps the section with a sentence when nothing is low', async () => {
    serve([at('a10001', 'HIGH1', 12000)])
    renderWithQuery(<TrafficSummary view={null} />)

    expect(await screen.findByText('No aircraft below 1,000 ft MSL in view.')).toBeInTheDocument()
  })
})

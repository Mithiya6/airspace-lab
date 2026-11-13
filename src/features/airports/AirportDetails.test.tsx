import type { Airport, AirportSnapshot } from '@common/airports.ts'
import type { Metar } from '@common/weather.ts'
import { hectopascalsToPa, knotsToMps, statuteMilesToMetres } from '@common/units.ts'
import { act, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { LoadState } from '../../shared/loadState.ts'
import { server } from '../../test/msw/server.ts'
import { renderWithQuery } from '../../test/render.tsx'
import { AirportDetails } from './AirportDetails.tsx'
import { useAirportSelection } from './airportSelectionStore.ts'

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
  elevationM: 3.99288,
  city: 'SAN FRANCISCO',
}

const metar: Metar = {
  icao: 'KSFO',
  observedAt: '2026-11-12T06:56:00.000Z',
  position: [-122.3656, 37.6196],
  windDirDeg: 0,
  windSpeedMs: 0,
  windGustMs: null,
  visibilityM: statuteMilesToMetres(10),
  visibilityAtLeast: true,
  altimeterPa: hectopascalsToPa(1013.3),
  temperatureC: 15,
  dewpointC: 10.6,
  clouds: [],
  verticalVisibilityM: null,
  weather: null,
  flightCategory: 'VFR',
  raw: 'METAR KSFO 120656Z 00000KT 10SM CLR 15/11 A2992',
}

function serveAirports(airports: Airport[]) {
  server.use(
    http.get('*/api/airports', () =>
      HttpResponse.json<AirportSnapshot>({ airports, fetchedAt: '2026-11-12T07:00:00Z' }),
    ),
  )
}

function renderDetails(weather: LoadState<Metar | null>, nowMs = Date.parse('2026-11-12T07:10:00.000Z')) {
  return renderWithQuery(<AirportDetails weather={weather} nowMs={nowMs} />)
}

describe('AirportDetails', () => {
  beforeEach(() => {
    useAirportSelection.setState({ selectedId: 'SFO' })
    serveAirports([sfo])
  })

  it('shows airport facts and a ready METAR with letters for flight category', async () => {
    renderDetails({ status: 'ready', data: metar })

    expect(await screen.findByText('Public')).toBeInTheDocument()
    expect(screen.getByText('Operational')).toBeInTheDocument()
    expect(screen.getByText('SAN FRANCISCO')).toBeInTheDocument()
    expect(screen.getByText('Calm')).toBeInTheDocument()
    expect(screen.getByText('10+ SM')).toBeInTheDocument()
    expect(screen.getByText('VFR')).toBeInTheDocument()
    expect(screen.getByText(/06:56 UTC/)).toBeInTheDocument()
    expect(screen.getByText(metar.raw)).toBeInTheDocument()
  })

  it('formats variable wind and marks an old observation', async () => {
    renderDetails(
      {
        status: 'ready',
        data: { ...metar, windDirDeg: 'variable', windSpeedMs: knotsToMps(3), flightCategory: null },
      },
      Date.parse('2026-11-12T09:00:00.000Z'),
    )

    expect(await screen.findByText('Variable 3 kt')).toBeInTheDocument()
    expect(screen.getByText('Not reported')).toBeInTheDocument()
    expect(screen.getByText(/Old observation/)).toBeInTheDocument()
  })

  it('shows each weather load state', async () => {
    const pending = renderDetails({ status: 'pending' })
    expect(await screen.findByText('Loading weather…')).toBeInTheDocument()
    pending.unmount()

    const failed = renderDetails({ status: 'error' })
    expect(await screen.findByText('Weather unavailable.')).toBeInTheDocument()
    failed.unmount()

    renderDetails({ status: 'ready', data: null })
    expect(await screen.findByText('No weather station at this airport.')).toBeInTheDocument()
  })

  it('keeps the METAR age current and marks an observation once it is past 90 minutes', async () => {
    const observed = Date.parse(metar.observedAt)
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    vi.setSystemTime(observed + 14 * 60_000)

    try {
      renderWithQuery(<AirportDetails weather={{ status: 'ready', data: metar }} />)

      expect(await screen.findByText(/14 min ago/)).toBeInTheDocument()

      act(() => {
        vi.advanceTimersByTime(30 * 60_000)
      })
      expect(screen.getByText(/44 min ago/)).toBeInTheDocument()
      expect(screen.queryByText(/Old observation/)).not.toBeInTheDocument()

      act(() => {
        vi.advanceTimersByTime(47 * 60_000)
      })
      expect(screen.getByText(/Old observation/)).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('says so when the selected airfield is missing from the data', async () => {
    serveAirports([])
    renderDetails({ status: 'ready', data: null })

    expect(await screen.findByText('This airfield is not in the current airport data.')).toBeInTheDocument()
  })
})

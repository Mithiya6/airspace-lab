import type { Airport, AirportSnapshot } from '@common/airports.ts'
import type { TrafficSnapshot } from '@common/aircraft.ts'
import { act, fireEvent, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { formatAirportKind } from '../../features/airports/index.ts'
import { useAirportSelection } from '../../features/airports/airportSelectionStore.ts'
import { useAircraftSelection } from '../../features/traffic/selectionStore.ts'
import { server } from '../../test/msw/server.ts'
import { renderWithQuery } from '../../test/render.tsx'
import { DashboardSearch } from './DashboardSearch.tsx'

const heliport: Airport = {
  id: 'JMC',
  ident: 'JMC',
  icao: 'KJMC',
  name: 'Commodore Center',
  kind: 'heliport',
  privateUse: true,
  military: false,
  operational: true,
  position: [-122.512891, 37.878561],
  elevationM: 0.6096,
  city: 'SAUSALITO',
}

describe('DashboardSearch', () => {
  beforeEach(() => {
    useAircraftSelection.setState({ selectedId: null })
    useAirportSelection.setState({ selectedId: null })
    server.use(
      http.get('*/api/traffic', () =>
        HttpResponse.json<TrafficSnapshot>({ time: '2026-11-13T08:00:00.000Z', source: 'fixture', aircraft: [] }),
      ),
      http.get('*/api/airports', () =>
        HttpResponse.json<AirportSnapshot>({ fetchedAt: '2026-11-13T08:00:00.000Z', airports: [heliport] }),
      ),
    )
  })

  it('labels a heliport by its kind', async () => {
    renderWithQuery(<DashboardSearch />)
    const input = await screen.findByRole('combobox', { name: 'Search aircraft or airports' })

    act(() => input.focus())
    fireEvent.change(input, { target: { value: 'jmc' } })

    expect(await screen.findByRole('option', { name: new RegExp(formatAirportKind('heliport')) })).toHaveTextContent(
      'Heliport · Commodore Center',
    )
  })
})

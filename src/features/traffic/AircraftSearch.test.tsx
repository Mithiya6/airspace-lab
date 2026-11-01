import type { Aircraft, TrafficSnapshot } from '@common/aircraft.ts'
import { act, fireEvent, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { server } from '../../test/msw/server.ts'
import { renderWithQuery } from '../../test/render.tsx'
import { AircraftSearch } from './AircraftSearch.tsx'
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

const fleet: Aircraft[] = [
  base,
  { ...base, icao24: 'a5cdb3', callsign: 'UAL1766', typeCode: 'A319' },
  { ...base, icao24: 'ac1b77', callsign: null, registration: 'N911CM', typeCode: 'EC35' },
  ...Array.from({ length: 8 }, (_, i) => ({ ...base, icao24: `b0000${i}`, callsign: `UAL20${i}` })),
]

async function renderSearch() {
  server.use(
    http.get('*/api/traffic', () =>
      HttpResponse.json<TrafficSnapshot>({ time: '2026-01-01T00:00:00.000Z', source: 'fixture', aircraft: fleet }),
    ),
  )
  const view = renderWithQuery(<AircraftSearch />)
  const input = screen.getByRole('combobox', { name: 'Search aircraft' })
  // Wait for the traffic query so the search has something to look through.
  await screen.findByRole('combobox', { name: 'Search aircraft' })
  return { ...view, input }
}

// React Aria only opens the menu for a focused field, as it is when a person types.
function type(input: HTMLElement, value: string) {
  act(() => input.focus())
  fireEvent.change(input, { target: { value } })
}

describe('AircraftSearch', () => {
  beforeEach(() => useAircraftSelection.setState({ selectedId: null }))

  it('shows no results until something is typed', async () => {
    await renderSearch()
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('matches callsign, registration and type, capped at six results', async () => {
    const { input } = await renderSearch()

    type(input, 'n911')
    expect(await screen.findByRole('option', { name: /N911CM/ })).toBeInTheDocument()

    type(input, 'ual')
    await screen.findByRole('option', { name: /UAL1766/ })
    expect(screen.getAllByRole('option')).toHaveLength(6)
  })

  it('selects the chosen aircraft and clears the field', async () => {
    const { input } = await renderSearch()

    type(input, 'ups')
    fireEvent.click(await screen.findByRole('option', { name: /UPS948/ }))

    expect(useAircraftSelection.getState().selectedId).toBe('a36659')
    expect(input).toHaveValue('')
    expect(screen.queryByText(/No aircraft match/)).not.toBeInTheDocument()
  })

  it('says so when nothing matches', async () => {
    const { input } = await renderSearch()

    type(input, 'zzz')
    expect(await screen.findByText(/No aircraft match/)).toBeInTheDocument()
  })
})

import type { AirspaceSnapshot } from '@common/airspace.ts'
import { feetToMetres } from '@common/units.ts'
import { fireEvent, screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it } from 'vitest'
import { server } from '../../test/msw/server.ts'
import { renderWithQuery } from '../../test/render.tsx'
import { ZoneDetails } from './ZoneDetails.tsx'
import { useZoneSelection } from './zoneSelectionStore.ts'

// Inside both zones served below: Hayward's surface Class D and a Class B shelf above it.
const OVER_HAYWARD: [number, number] = [-122.07, 37.66]

const stacked: AirspaceSnapshot = {
  source: 'fixture',
  effective: null,
  zones: [
    {
      id: 'sfo-b-3000',
      ident: 'SFO',
      name: 'SAN FRANCISCO CLASS B',
      airspaceClass: 'B',
      floor: { altitudeM: feetToMetres(3000), reference: 'MSL' },
      ceiling: { altitudeM: feetToMetres(10_000), reference: 'MSL', inclusive: true },
      hours: 'continuous',
      polygon: [
        [
          [-122.2, 37.6],
          [-122.0, 37.6],
          [-122.0, 37.75],
          [-122.2, 37.75],
          [-122.2, 37.6],
        ],
      ],
    },
    {
      id: 'hwd-d',
      ident: 'HWD',
      name: 'HAYWARD CLASS D',
      airspaceClass: 'D',
      floor: { altitudeM: 0, reference: 'SFC' },
      ceiling: { altitudeM: feetToMetres(1500), reference: 'MSL', inclusive: false },
      hours: 'part-time',
      polygon: [
        [
          [-122.19, 37.64],
          [-122.05, 37.64],
          [-122.05, 37.72],
          [-122.19, 37.64],
        ],
      ],
    },
  ],
}

describe('ZoneDetails', () => {
  afterEach(() => useZoneSelection.setState({ selectedId: null, point: null }))

  it('shows the floor, ceiling, class and hours of the selected zone', async () => {
    useZoneSelection.setState({ selectedId: 'hwd-d' })
    renderWithQuery(<ZoneDetails />)

    expect(await screen.findByText('Hayward Class D')).toBeInTheDocument()
    expect(screen.getAllByRole('definition').map((d) => d.textContent)).toEqual([
      'Hayward Class D',
      'Surface',
      'Below 1,500 ft MSL',
      'Part-time (hours not in this data)',
    ])
  })

  it('lists every zone over a clicked point from the ground up, with the clicked one selected', async () => {
    server.use(http.get('*/api/airspace', () => HttpResponse.json(stacked)))
    useZoneSelection.getState().selectAt(OVER_HAYWARD, 'sfo-b-3000')
    renderWithQuery(<ZoneDetails />)

    const stack = await screen.findByRole('list', { name: '2 zones over this point' })
    const rows = within(stack).getAllByRole('button')
    expect(rows.map((r) => r.textContent)).toEqual(['HWD Class DSurface – Below 1,500 ft MSL', 'SFO Class B3,000 ft MSL – 10,000 ft MSL'])
    expect(rows[1]).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('San Francisco Class B')).toBeInTheDocument()

    fireEvent.click(rows[0] ?? stack)
    expect(screen.getByText('Hayward Class D')).toBeInTheDocument()
    expect(useZoneSelection.getState().point).toEqual(OVER_HAYWARD)
  })

  it('shows a single zone as facts, not a one-row list plus the same facts again', async () => {
    useZoneSelection.getState().selectAt(OVER_HAYWARD, 'hwd-d')
    renderWithQuery(<ZoneDetails />)

    expect(await screen.findByText('Hayward Class D')).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    expect(screen.queryByText(/zone over this point/)).not.toBeInTheDocument()
  })

  it('says so when the selected zone is not in the data', async () => {
    useZoneSelection.setState({ selectedId: 'gone' })
    renderWithQuery(<ZoneDetails />)

    expect(await screen.findByText('This zone is not in the current airspace data.')).toBeInTheDocument()
  })
})

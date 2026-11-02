import type { AirspaceZone } from '@common/airspace.ts'
import { feetToMetres } from '@common/units.ts'
import { fireEvent, screen, within } from '@testing-library/react'
import { delay, http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../../test/msw/server.ts'
import { renderWithQuery } from '../../test/render.tsx'
import { DroneCheck } from './DroneCheck.tsx'

// Inside the default mock's 100 ft grid cell and this Hayward Class D (surface to just below 1,500 ft).
const OVER_HAYWARD: [number, number] = [-122.07, 37.66]

const hayward: AirspaceZone = {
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
}

const rows = () => within(screen.getByRole('list')).getAllByRole('listitem').map((li) => li.textContent)

describe('DroneCheck', () => {
  it('shows the LAANC ceiling and the zone at the default 100 ft, with the plain-words disclaimer', async () => {
    renderWithQuery(<DroneCheck point={OVER_HAYWARD} zones={[hayward]} />)

    expect(await screen.findByText('HWD Class D: ATC / LAANC authorization required')).toBeInTheDocument()
    expect(rows()[0]).toBe('LAANC can authorize up to 100 ft AGL100 ft is within that ceiling.')
    expect(screen.getByText(/Ground about 50 ft above sea level \(approximate\)\. Not FAA authorization/)).toBeInTheDocument()
  })

  it('moves in 50 ft steps and says when the height is above the ceiling', async () => {
    renderWithQuery(<DroneCheck point={OVER_HAYWARD} zones={[hayward]} />)
    const height = screen.getByRole('slider', { name: 'Height above ground' })

    fireEvent.change(height, { target: { value: '200' } })

    expect(height).toHaveAttribute('step', '50')
    expect(height).toHaveAttribute('aria-valuetext', '200 feet above ground')
    expect(await screen.findByText('200 ft is above it. Requests above the ceiling need further FAA coordination.')).toBeInTheDocument()
  })

  it('shows the ceiling at once and waits for the slow ground height on its own line', async () => {
    server.use(
      http.get('*/api/elevation', async () => {
        await delay('infinite')
        return HttpResponse.json({})
      }),
    )
    renderWithQuery(<DroneCheck point={OVER_HAYWARD} zones={[hayward]} />)

    expect(await screen.findByText('LAANC can authorize up to 100 ft AGL')).toBeInTheDocument()
    expect(screen.getByText('Checking ground height…')).toBeInTheDocument()
  })

  it('keeps the ceiling when the ground height fails, and says airspace was not checked', async () => {
    server.use(http.get('*/api/elevation', () => new HttpResponse(null, { status: 502 })))
    renderWithQuery(<DroneCheck point={OVER_HAYWARD} zones={[hayward]} />)

    expect(await screen.findByText('Ground elevation unavailable')).toBeInTheDocument()
    expect(screen.getByText('LAANC can authorize up to 100 ft AGL')).toBeInTheDocument()
  })

  it('never reads a grid that is still loading as "outside the grid"', () => {
    server.use(
      http.get('*/api/uas-grid', async () => {
        await delay('infinite')
        return HttpResponse.json({})
      }),
    )
    renderWithQuery(<DroneCheck point={OVER_HAYWARD} zones={[hayward]} />)

    expect(screen.getByText('Loading the facility map…')).toBeInTheDocument()
    expect(screen.queryByText('No facility map ceiling here')).not.toBeInTheDocument()
  })
})

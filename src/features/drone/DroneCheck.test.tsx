import type { Aircraft } from '@common/aircraft.ts'
import type { AirspaceZone } from '@common/airspace.ts'
import type { CeilingEvidence } from '@common/ceilingEvidence.ts'
import { feetToMetres } from '@common/units.ts'
import { fireEvent, screen, within } from '@testing-library/react'
import { delay, http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../../test/msw/server.ts'
import type { LoadState } from '../../shared/loadState.ts'
import { renderWithQuery } from '../../test/render.tsx'
import { DroneCheck } from './DroneCheck.tsx'
import type { RestrictionSource } from './droneCheck.ts'

// Inside the default mock's 100 ft grid cell and this Hayward Class D (surface to just below 1,500 ft).
const OVER_HAYWARD: [number, number] = [-122.07, 37.66]
const LOS_ANGELES: [number, number] = [-118.41, 33.94]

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

const zones: LoadState<readonly AirspaceZone[]> = { status: 'ready', data: [hayward] }
const none: RestrictionSource = { status: 'ready', data: [] }
const noTraffic: LoadState<readonly Aircraft[]> = { status: 'ready', data: [] }
const noEvidence: LoadState<CeilingEvidence> = {
  status: 'ready',
  data: {
    region: 'sfbay',
    windowStart: 0,
    windowEnd: 24 * 60 * 60 * 1000,
    minutesExpected: 1_440,
    minutesCollected: 1_440,
    cells: [],
  },
}
const sources = { tfrs: none, charted: none, traffic: noTraffic, evidence: noEvidence }

describe('DroneCheck', () => {
  it('shows the LAANC ceiling and the zone at the default 100 ft, with the plain-words disclaimer', async () => {
    renderWithQuery(<DroneCheck point={OVER_HAYWARD} zones={zones} {...sources} />)

    expect(await screen.findByText('HWD Class D: ATC / LAANC authorization required')).toBeInTheDocument()
    expect(rows()[0]).toBe('LAANC can authorize up to 100 ft AGL100 ft is within that ceiling.')
    expect(screen.getByText(/Ground about 50 ft above sea level \(approximate\)\. Not FAA authorization/)).toBeInTheDocument()
  })

  it('moves in 50 ft steps and says when the height is above the ceiling', async () => {
    renderWithQuery(<DroneCheck point={OVER_HAYWARD} zones={zones} {...sources} />)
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
    renderWithQuery(<DroneCheck point={OVER_HAYWARD} zones={zones} {...sources} />)

    expect(await screen.findByText('LAANC can authorize up to 100 ft AGL')).toBeInTheDocument()
    expect(screen.getByText('Checking ground height…')).toBeInTheDocument()
  })

  it('keeps the ceiling when the ground height fails, and says airspace was not checked', async () => {
    server.use(http.get('*/api/elevation', () => new HttpResponse(null, { status: 502 })))
    renderWithQuery(<DroneCheck point={OVER_HAYWARD} zones={zones} {...sources} />)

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
    renderWithQuery(<DroneCheck point={OVER_HAYWARD} zones={zones} {...sources} />)

    expect(screen.getByText('Loading the facility map…')).toBeInTheDocument()
    expect(screen.queryByText('No facility map ceiling here')).not.toBeInTheDocument()
  })

  it('waits for the restriction lists instead of reading "loading" as "none"', async () => {
    renderWithQuery(<DroneCheck point={OVER_HAYWARD} zones={zones} tfrs={{ status: 'pending' }} charted={none} traffic={noTraffic} evidence={noEvidence} />)

    expect(await screen.findByText('HWD Class D: ATC / LAANC authorization required')).toBeInTheDocument()
    expect(screen.getByText('Checking TFRs and restrictions…')).toBeInTheDocument()
    expect(screen.queryByText('No TFR or charted restriction here')).not.toBeInTheDocument()
  })

  it('says airspace was not checked when the airspace feed failed', async () => {
    renderWithQuery(<DroneCheck point={OVER_HAYWARD} zones={{ status: 'error' }} {...sources} />)

    expect(await screen.findByText('Airspace data unavailable')).toBeInTheDocument()
    expect(screen.queryByText('Not inside Class B, C or D')).not.toBeInTheDocument()
  })

  it('outside the region says nothing was checked, and asks the server for nothing', async () => {
    let elevationRequests = 0
    server.use(
      http.get('*/api/elevation', () => {
        elevationRequests += 1
        return new HttpResponse(null, { status: 400 })
      }),
    )
    renderWithQuery(<DroneCheck point={LOS_ANGELES} zones={zones} {...sources} />)

    expect(rows()).toEqual([
      'Outside the SF Bay Area dataNothing was checked at this point: this app only loads FAA data for that region.',
    ])
    expect(screen.queryByRole('slider')).not.toBeInTheDocument()
    await delay(50)
    expect(elevationRequests).toBe(0)
  })

  it('says "TFRs unavailable" when the TFR feed failed', async () => {
    renderWithQuery(<DroneCheck point={OVER_HAYWARD} zones={zones} tfrs={{ status: 'error' }} charted={none} traffic={noTraffic} evidence={noEvidence} />)

    expect(await screen.findByText('TFRs unavailable')).toBeInTheDocument()
    expect(screen.queryByText('No TFR or charted restriction here')).not.toBeInTheDocument()
  })
})

import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../../test/msw/server.ts'
import { renderWithQuery } from '../../test/render.tsx'
import { TrafficStatus } from './TrafficStatus.tsx'

describe('TrafficStatus', () => {
  it('shows the aircraft count and labels fixture data as demo data', async () => {
    renderWithQuery(<TrafficStatus />)

    expect(screen.getByText('Loading traffic…')).toBeInTheDocument()
    expect(await screen.findByText(/1 aircraft · Demo data/)).toBeInTheDocument()
  })

  it('credits adsb.lol when the data is live', async () => {
    server.use(
      http.get('*/api/traffic', () =>
        HttpResponse.json({ time: '2026-01-01T00:00:00.000Z', source: 'adsblol', aircraft: [] }),
      ),
    )
    renderWithQuery(<TrafficStatus />)

    expect(await screen.findByRole('link', { name: 'adsb.lol' })).toHaveAttribute('href', 'https://adsb.lol')
  })

  it('shows Traffic unavailable when the BFF fails', async () => {
    server.use(http.get('*/api/traffic', () => new HttpResponse(null, { status: 502 })))
    renderWithQuery(<TrafficStatus />)

    expect(await screen.findByText('Traffic unavailable')).toBeInTheDocument()
  })
})

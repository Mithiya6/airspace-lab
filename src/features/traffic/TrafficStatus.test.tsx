import { screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../../test/msw/server.ts'
import { renderWithQuery } from '../../test/render.tsx'
import { TrafficStatus } from './TrafficStatus.tsx'

function serveLive(ageMs: number) {
  let answered = false
  server.use(
    http.get('*/api/traffic', () => {
      answered = true
      return HttpResponse.json({ time: new Date(Date.now() - ageMs).toISOString(), source: 'adsblol', aircraft: [] })
    }),
  )
  return () => answered
}

describe('TrafficStatus', () => {
  it('labels fixture data as demo data', async () => {
    renderWithQuery(<TrafficStatus />)

    expect(await screen.findByText('Demo data')).toBeInTheDocument()
  })

  it('stays quiet while live data is fresh', async () => {
    const answered = serveLive(5_000)
    const { container } = renderWithQuery(<TrafficStatus />)

    await waitFor(() => expect(answered()).toBe(true))
    await waitFor(() => expect(container).toBeEmptyDOMElement())
  })

  it('says how old the data is once it is stale', async () => {
    serveLive(3 * 60_000)
    renderWithQuery(<TrafficStatus />)

    expect(await screen.findByText('Traffic delayed: data 3 min old')).toBeInTheDocument()
  })

  it('shows Traffic unavailable when the BFF fails', async () => {
    server.use(http.get('*/api/traffic', () => new HttpResponse(null, { status: 502 })))
    renderWithQuery(<TrafficStatus />)

    expect(await screen.findByText('Traffic unavailable')).toBeInTheDocument()
  })
})

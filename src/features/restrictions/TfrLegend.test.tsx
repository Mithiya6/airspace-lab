import type { RestrictionSnapshot } from '@common/restrictions.ts'
import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../../test/msw/server.ts'
import { renderWithQuery } from '../../test/render.tsx'
import { TfrLegend } from './TfrLegend.tsx'

const beale: RestrictionSnapshot['restrictions'][number] = {
  id: 'tfr-6/2547-1759',
  kind: 'tfr',
  notamId: '6/2547',
  name: 'Beale AFB',
  floor: { reference: 'MSL', altitudeM: 1249.68 },
  ceiling: { reference: 'STD', altitudeM: 5486.4, inclusive: true },
  schedule: { type: 'window', periods: [{ from: '2026-11-01T10:00:00Z', to: '2027-03-14T09:59:00Z', daily: null }] },
  geometry: {
    type: 'polygon',
    polygon: [
      [
        [-121.4375, 39.30098401],
        [-121.4002184, 39.29844376],
        [-121.36407744, 39.29090073],
        [-121.4375, 39.30098401],
      ],
    ],
  },
}

describe('TfrLegend', () => {
  it('says none are published when the feed answers with an empty list', async () => {
    renderWithQuery(<TfrLegend />)
    expect(await screen.findByText('No TFRs published for SF Bay Area.')).toBeInTheDocument()
  })

  it('counts published TFR areas', async () => {
    server.use(http.get('*/api/tfrs', () => HttpResponse.json<RestrictionSnapshot>({ source: 'faa-tfr', restrictions: [beale] })))
    renderWithQuery(<TfrLegend />)
    expect(await screen.findByText('1 TFR area published for SF Bay Area.')).toBeInTheDocument()
  })

  it('says "unavailable" when the feed fails, never "no TFRs"', async () => {
    server.use(
      http.get('*/api/tfrs', () =>
        HttpResponse.json({ error: { code: 'upstream_unavailable', message: 'A data source is unavailable' } }, { status: 502 }),
      ),
    )
    renderWithQuery(<TfrLegend />)

    expect(await screen.findByText('TFRs unavailable. Check the FAA before flying.')).toBeInTheDocument()
    expect(screen.queryByText(/No TFRs/)).not.toBeInTheDocument()
  })
})

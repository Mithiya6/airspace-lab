import type { CeilingEvidence } from '@common/ceilingEvidence.ts'
import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../../test/msw/server.ts'
import { renderWithQuery } from '../../test/render.tsx'
import { EvidenceLegend } from './EvidenceLegend.tsx'

const windowStart = 1_700_000_000_000

const sample: CeilingEvidence = {
  region: 'sfbay',
  windowStart,
  windowEnd: windowStart + 24 * 60 * 60 * 1000,
  minutesExpected: 1440,
  minutesCollected: 1380,
  passesQnh: 0,
  passesPressure: 12,
  qnhIcao: null,
  cells: [],
}

describe('EvidenceLegend', () => {
  it('states the window, the coverage and that the counts are ADS-B only', async () => {
    server.use(http.get('*/api/ceiling-evidence', () => HttpResponse.json(sample)))
    renderWithQuery(<EvidenceLegend />)

    expect(await screen.findByText('Last 24 h · data for 1,380 of 1,440 minutes · ADS-B only')).toBeInTheDocument()
    expect(screen.getByText('1 pass')).toBeInTheDocument()
    expect(screen.getByText('2–3 passes')).toBeInTheDocument()
    expect(screen.getByText('4–9 passes')).toBeInTheDocument()
    expect(screen.getByText('10 or more passes')).toBeInTheDocument()
    expect(
      screen.getByText(
        'Manned aircraft seen no higher than 500 ft above the drone ceiling. Colour shows passes other than landing or departing traffic.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('Pressure altitude (approx.).')).toBeInTheDocument()
  })

  it('names the QNH station when every pass used a corrected height', async () => {
    server.use(
      http.get('*/api/ceiling-evidence', () =>
        HttpResponse.json({ ...sample, passesQnh: 12, passesPressure: 0, qnhIcao: 'KSFO' }),
      ),
    )
    renderWithQuery(<EvidenceLegend />)

    expect(await screen.findByText('Heights corrected with QNH from KSFO.')).toBeInTheDocument()
  })

  it('states both counts when the window mixes QNH and pressure passes', async () => {
    server.use(
      http.get('*/api/ceiling-evidence', () =>
        HttpResponse.json({ ...sample, passesQnh: 10, passesPressure: 2, qnhIcao: 'KSFO' }),
      ),
    )
    renderWithQuery(<EvidenceLegend />)

    expect(
      await screen.findByText('10 of 12 passes corrected with QNH from KSFO; the rest pressure altitude (approx.).'),
    ).toBeInTheDocument()
  })

  it('says the evidence is unavailable when the feed fails, and shows no coverage count', async () => {
    server.use(
      http.get('*/api/ceiling-evidence', () =>
        HttpResponse.json({ error: { code: 'upstream_unavailable', message: 'A data source is unavailable' } }, { status: 502 }),
      ),
    )
    renderWithQuery(<EvidenceLegend />)

    expect(await screen.findByText('Ceiling evidence unavailable')).toBeInTheDocument()
    expect(screen.queryByText(/data for/)).not.toBeInTheDocument()
  })
})

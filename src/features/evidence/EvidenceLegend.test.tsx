import type { CeilingEvidence } from '@common/ceilingEvidence.ts'
import { fireEvent, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { server } from '../../test/msw/server.ts'
import { renderWithQuery } from '../../test/render.tsx'
import { useEvidenceWindow } from './evidenceWindowStore.ts'
import { EvidenceLegend } from './EvidenceLegend.tsx'

const windowStart = 1_700_000_000_000

const sample: CeilingEvidence = {
  region: 'sfbay',
  window: '24h',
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
  beforeEach(() => {
    useEvidenceWindow.setState({ window: '24h' })
  })

  it('states the window, the coverage and that the counts are ADS-B only', async () => {
    server.use(http.get('*/api/ceiling-evidence', () => HttpResponse.json(sample)))
    renderWithQuery(<EvidenceLegend />)

    expect(await screen.findByText('Last 24 h · data for 1,380 of 1,440 minutes · ADS-B only')).toBeInTheDocument()
    expect(screen.getByText('7 d and 30 d run to the end of yesterday (UTC).')).toBeInTheDocument()
    expect(screen.getByRole('radiogroup', { name: 'Evidence time window' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: '24 h' })).toBeChecked()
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

  it('requests the selected multi-day window', async () => {
    let requestedWindow: string | null = null
    server.use(
      http.get('*/api/ceiling-evidence', ({ request }) => {
        requestedWindow = new URL(request.url).searchParams.get('window')
        const windowParam = requestedWindow ?? '24h'
        if (windowParam === '7d') {
          return HttpResponse.json({
            ...sample,
            window: '7d',
            windowEnd: windowStart + 7 * 24 * 60 * 60 * 1000,
            minutesExpected: 7 * 1440,
          })
        }
        return HttpResponse.json(sample)
      }),
    )
    renderWithQuery(<EvidenceLegend />)
    await screen.findByText('Last 24 h · data for 1,380 of 1,440 minutes · ADS-B only')

    fireEvent.click(screen.getByRole('radio', { name: '7 d' }))
    expect(
      await screen.findByText(
        '7 d through the end of yesterday (UTC) · data for 1,380 of 10,080 minutes · ADS-B only',
      ),
    ).toBeInTheDocument()
    expect(requestedWindow).toBe('7d')
    expect(useEvidenceWindow.getState().window).toBe('7d')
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

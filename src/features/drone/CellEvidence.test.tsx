import type { CeilingEvidence, CeilingEvidenceCell } from '@common/ceilingEvidence.ts'
import type { LngLat } from '@common/geo.ts'
import { feetToMetres } from '@common/units.ts'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { LoadState } from '../../shared/loadState.ts'
import { CellEvidence } from './CellEvidence.tsx'

const inside: LngLat = [-122.25418226, 37.51250615]
const corner: LngLat = [-122.25835, 37.50834]

const cell: CeilingEvidenceCell = {
  southWest: corner,
  ceilingAglM: feetToMetres(200),
  passes: 6,
  surfacePasses: 0,
  otherPasses: 6,
  aircraft: 4,
  lowestAglM: feetToMetres(350),
  lastSeen: 1_700_000_000_000,
  nearAirport: null,
}

function evidence(
  minutesCollected: number,
  cells: CeilingEvidenceCell[] = [],
  height: { passesQnh?: number; passesPressure?: number; qnhIcao?: string | null } = {},
): LoadState<CeilingEvidence> {
  const firstCell = cells[0]
  return {
    status: 'ready',
    data: {
      region: 'sfbay',
      window: '24h',
      windowStart: 0,
      windowEnd: 24 * 60 * 60 * 1000,
      minutesExpected: 1_440,
      minutesCollected,
      passesQnh: height.passesQnh ?? 0,
      passesPressure: height.passesPressure ?? (firstCell === undefined ? 0 : firstCell.passes),
      qnhIcao: height.qnhIcao ?? null,
      cells,
    },
  }
}

const VERDICT = /\b(unsafe|violation|no-fly|allowed|permitted|forbidden|prohibited)\b/i

describe('CellEvidence', () => {
  it('states the passes, the ceiling and the lowest height for the cell under the point', () => {
    render(<CellEvidence point={inside} evidence={evidence(1_380, [cell])} />)

    expect(screen.getByText('Observed in this cell (last 24 h, data for 1,380 of 1,440 minutes)')).toBeInTheDocument()
    expect(
      screen.getByText('6 low passes by 4 manned aircraft no higher than 500 ft above the 200 ft drone ceiling'),
    ).toBeInTheDocument()
    expect(screen.getByText('lowest about 350 ft above ground')).toBeInTheDocument()
    expect(screen.getByText('ADS-B only · pressure altitude (approx.) · evidence, not a ruling')).toBeInTheDocument()
    expect(screen.queryByText(/Near .+ means the centre/)).not.toBeInTheDocument()
  })

  it('states near-airfield low passes as below 200 ft, not as a landing verdict', () => {
    const near: CeilingEvidenceCell = {
      ...cell,
      passes: 6,
      surfacePasses: 2,
      otherPasses: 4,
      nearAirport: 'KSFO',
    }
    render(<CellEvidence point={inside} evidence={evidence(1_380, [near])} />)

    expect(
      screen.getByText(
        '6 low passes by 4 manned aircraft no higher than 500 ft above the 200 ft drone ceiling, of which 2 were below 200 ft near KSFO (landing or departing traffic)',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Near KSFO means the centre of this grid square is within range of the airfield. Ground height is approximate.',
      ),
    ).toBeInTheDocument()
  })

  it('uses singular wording for one surface pass', () => {
    const near: CeilingEvidenceCell = {
      ...cell,
      passes: 1,
      surfacePasses: 1,
      otherPasses: 0,
      aircraft: 1,
      nearAirport: 'KSQL',
    }
    render(<CellEvidence point={inside} evidence={evidence(1_380, [near])} />)
    expect(
      screen.getByText(
        '1 low pass by 1 manned aircraft no higher than 500 ft above the 200 ft drone ceiling, of which 1 was below 200 ft near KSQL (landing or departing traffic)',
      ),
    ).toBeInTheDocument()
  })

  it('names the QNH station when every pass used a corrected height', () => {
    render(
      <CellEvidence
        point={inside}
        evidence={evidence(1_380, [cell], { passesQnh: 6, passesPressure: 0, qnhIcao: 'KSFO' })}
      />,
    )
    expect(screen.getByText('ADS-B only · Heights corrected with QNH from KSFO · evidence, not a ruling')).toBeInTheDocument()
  })

  it('states both counts when the window mixes QNH and pressure passes', () => {
    render(
      <CellEvidence
        point={inside}
        evidence={evidence(1_380, [cell], { passesQnh: 4, passesPressure: 2, qnhIcao: 'KSFO' })}
      />,
    )
    expect(
      screen.getByText(
        'ADS-B only · 4 of 6 passes corrected with QNH from KSFO; the rest pressure altitude (approx.) · evidence, not a ruling',
      ),
    ).toBeInTheDocument()
  })

  it('does not show a height for readings near or below the ground', () => {
    const NEAR_GROUND = 'lowest reading near or below ground level (pressure altitude, not corrected for local pressure)'
    for (const lowestFt of [-203, 0, 49]) {
      const { unmount } = render(
        <CellEvidence point={inside} evidence={evidence(1_380, [{ ...cell, lowestAglM: feetToMetres(lowestFt) }])} />,
      )
      expect(screen.getByText(NEAR_GROUND)).toBeInTheDocument()
      expect(screen.queryByText(/lowest about/)).not.toBeInTheDocument()
      unmount()
    }

    render(<CellEvidence point={inside} evidence={evidence(1_380, [{ ...cell, lowestAglM: feetToMetres(50) }])} />)
    expect(screen.getByText('lowest about 50 ft above ground')).toBeInTheDocument()
  })

  it('keeps the near-ground pressure caveat when any pass in the window is uncorrected', () => {
    render(
      <CellEvidence
        point={inside}
        evidence={evidence(
          1_380,
          [{ ...cell, lowestAglM: feetToMetres(10) }],
          { passesQnh: 4, passesPressure: 2, qnhIcao: 'KSFO' },
        )}
      />,
    )
    expect(
      screen.getByText('lowest reading near or below ground level (pressure altitude, not corrected for local pressure)'),
    ).toBeInTheDocument()
  })

  it('drops the near-ground pressure caveat only when every pass used QNH', () => {
    render(
      <CellEvidence
        point={inside}
        evidence={evidence(
          1_380,
          [{ ...cell, lowestAglM: feetToMetres(10) }],
          { passesQnh: 6, passesPressure: 0, qnhIcao: 'KSFO' },
        )}
      />,
    )
    expect(screen.getByText('lowest reading near or below ground level')).toBeInTheDocument()
    expect(screen.queryByText(/not corrected for local pressure/)).not.toBeInTheDocument()
  })

  it('says there were no low passes only when coverage is at least 80%', () => {
    const { rerender } = render(<CellEvidence point={inside} evidence={evidence(1_152)} />)
    expect(screen.getByText('No low passes recorded here in the last 24 h')).toBeInTheDocument()

    rerender(<CellEvidence point={inside} evidence={evidence(1_151)} />)
    expect(screen.getByText('Not enough data yet')).toBeInTheDocument()
    expect(screen.queryByText('No low passes recorded here in the last 24 h')).not.toBeInTheDocument()
    expect(screen.queryByText(/0 manned/)).not.toBeInTheDocument()
  })

  it('says the evidence is unavailable when the feed failed, and shows no count', () => {
    render(<CellEvidence point={inside} evidence={{ status: 'error' }} />)

    expect(screen.getByText('Ceiling evidence unavailable')).toBeInTheDocument()
    expect(screen.queryByText(/data for/)).not.toBeInTheDocument()
    expect(screen.queryByText(/0/)).not.toBeInTheDocument()
    expect(screen.queryByText('No low passes recorded here in the last 24 h')).not.toBeInTheDocument()
  })

  it('waits while the feed is loading instead of reading that as no passes', () => {
    render(<CellEvidence point={inside} evidence={{ status: 'pending' }} />)

    expect(screen.getByText('Loading ceiling evidence…')).toBeInTheDocument()
    expect(screen.queryByText('No low passes recorded here in the last 24 h')).not.toBeInTheDocument()
    expect(screen.queryByText('Not enough data yet')).not.toBeInTheDocument()
  })

  it('never gives a verdict', () => {
    const states: LoadState<CeilingEvidence>[] = [
      { status: 'pending' },
      { status: 'error' },
      evidence(1_440, [cell]),
      evidence(1_440),
      evidence(100),
    ]
    for (const state of states) {
      const { unmount } = render(<CellEvidence point={inside} evidence={state} />)
      expect(document.body.textContent ?? '').not.toMatch(VERDICT)
      unmount()
    }
  })
})

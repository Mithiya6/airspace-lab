import {
  cellKey,
  cellKeyFromCorner,
  PASS_BUFFER_M,
  SURFACE_AGL_M,
  type CeilingEvidence,
  type CeilingEvidenceCell,
} from '@common/ceilingEvidence.ts'
import type { LngLat } from '@common/geo.ts'
import { metresToFeet } from '@common/units.ts'
import { heightSourceLabel } from '../../shared/evidenceHeightSource.ts'
import type { LoadState } from '../../shared/loadState.ts'

const MIN_COVERAGE = 0.8

const count = new Intl.NumberFormat('en-US')
const feet = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const BUFFER_FT = Math.round(metresToFeet(PASS_BUFFER_M))
const SURFACE_FT = Math.round(metresToFeet(SURFACE_AGL_M))
const NEAR_GROUND_FT = 50

type CellEvidenceProps = Readonly<{
  point: LngLat
  evidence: LoadState<CeilingEvidence>
}>

function cellAt(point: LngLat, cells: readonly CeilingEvidenceCell[]): CeilingEvidenceCell | undefined {
  const key = cellKey(point)
  return cells.find((cell) => cellKeyFromCorner(cell.southWest) === key)
}

function coverageEnough(evidence: CeilingEvidence): boolean {
  if (evidence.minutesExpected <= 0) return false
  return evidence.minutesCollected / evidence.minutesExpected >= MIN_COVERAGE
}

function tally(n: number, singular: string, plural: string): string {
  return n === 1 ? `1 ${singular}` : `${count.format(n)} ${plural}`
}

function passesText(cell: CeilingEvidenceCell, ceilingFt: string): string {
  const passesLabel = tally(cell.passes, 'low pass', 'low passes')
  const aircraftLabel = tally(cell.aircraft, 'manned aircraft', 'manned aircraft')
  const base = `${passesLabel} by ${aircraftLabel} no higher than ${BUFFER_FT} ft above the ${ceilingFt} ft drone ceiling`
  if (cell.surfacePasses > 0 && cell.nearAirport !== null) {
    const near = tally(cell.surfacePasses, 'was', 'were')
    return `${base}, of which ${near} below ${SURFACE_FT} ft near ${cell.nearAirport} (landing or departing traffic)`
  }
  return base
}

// Drop the pressure caveat only when every pass in the window used QNH.
function lowestText(lowestAglM: number, allQnh: boolean): string {
  const lowestFt = metresToFeet(lowestAglM)
  if (lowestFt < NEAR_GROUND_FT) {
    return allQnh
      ? 'lowest reading near or below ground level'
      : 'lowest reading near or below ground level (pressure altitude, not corrected for local pressure)'
  }
  return `lowest about ${feet.format(lowestFt)} ft above ground`
}

function windowLabel(window: CeilingEvidence['window']): string {
  if (window === '7d') return 'last 7 d'
  if (window === '30d') return 'last 30 d'
  return 'last 24 h'
}

function observedLine(evidence: CeilingEvidence): string {
  const collected = count.format(evidence.minutesCollected)
  const expected = count.format(evidence.minutesExpected)
  return `Observed in this cell (${windowLabel(evidence.window)}, data for ${collected} of ${expected} minutes)`
}

export function CellEvidence({ point, evidence }: CellEvidenceProps) {
  const cell = evidence.status === 'ready' ? cellAt(point, evidence.data.cells) : undefined

  return (
    <section aria-labelledby="cell-evidence-heading" className="flex flex-col gap-1.5 border-t border-line pt-3">
      <h4 id="cell-evidence-heading" className="text-sm font-semibold">
        Ceiling evidence
      </h4>
      <CellEvidenceBody evidence={evidence} cell={cell} />
      {evidence.status === 'ready' && (
        <>
          <p className="m-0 text-xs text-fg-faint">
            ADS-B only · {heightSourceLabel(evidence.data)} · evidence, not a ruling
          </p>
          {cell !== undefined && cell.surfacePasses > 0 && cell.nearAirport !== null && (
            <p className="m-0 text-xs text-fg-faint">
              Near {cell.nearAirport} means the centre of this grid square is within range of the airfield. Ground
              height is approximate.
            </p>
          )}
        </>
      )}
    </section>
  )
}

function CellEvidenceBody({
  evidence,
  cell,
}: {
  evidence: LoadState<CeilingEvidence>
  cell: CeilingEvidenceCell | undefined
}) {
  if (evidence.status === 'pending') return <p className="m-0 text-fg-muted">Loading ceiling evidence…</p>
  if (evidence.status === 'error') return <p className="m-0">Ceiling evidence unavailable</p>

  const quiet = coverageEnough(evidence.data)
    ? `No low passes recorded here in the ${windowLabel(evidence.data.window)}`
    : 'Not enough data yet'
  const allQnh = evidence.data.passesQnh > 0 && evidence.data.passesPressure === 0

  return (
    <div className="flex flex-col gap-0.5">
      <p className="m-0">{observedLine(evidence.data)}</p>
      {cell ? (
        <>
          <p className="m-0">{passesText(cell, feet.format(metresToFeet(cell.ceilingAglM)))}</p>
          <p className="m-0">{lowestText(cell.lowestAglM, allQnh)}</p>
        </>
      ) : (
        <p className="m-0">{quiet}</p>
      )}
    </div>
  )
}

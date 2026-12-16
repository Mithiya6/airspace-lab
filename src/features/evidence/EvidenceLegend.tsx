import type { CeilingEvidence, EvidenceWindow } from '@common/ceilingEvidence.ts'
import { Radio, RadioGroup } from 'react-aria-components'
import { heightSourceLabel } from '../../shared/evidenceHeightSource.ts'
import { EVIDENCE_HEX, PASS_STEPS } from './style.ts'
import { useEvidenceWindow } from './evidenceWindowStore.ts'
import { useCeilingEvidence } from './useCeilingEvidence.ts'

const MINUTES = new Intl.NumberFormat('en-US')
const HOUR_MS = 60 * 60 * 1000

const WINDOW_OPTIONS: { id: EvidenceWindow; label: string }[] = [
  { id: '24h', label: '24 h' },
  { id: '7d', label: '7 d' },
  { id: '30d', label: '30 d' },
]

function coverageLine(evidence: CeilingEvidence): string {
  const collected = MINUTES.format(evidence.minutesCollected)
  const expected = MINUTES.format(evidence.minutesExpected)
  return `${windowSpan(evidence)} · data for ${collected} of ${expected} minutes · ADS-B only`
}

function windowSpan(evidence: CeilingEvidence): string {
  if (evidence.window === '7d') return '7 d through the end of yesterday (UTC)'
  if (evidence.window === '30d') return '30 d through the end of yesterday (UTC)'
  const hours = Math.round((evidence.windowEnd - evidence.windowStart) / HOUR_MS)
  return `Last ${hours} h`
}

function heightLegendLine(evidence: CeilingEvidence | undefined): string {
  if (evidence === undefined) return 'Pressure altitude (approx.).'
  const label = heightSourceLabel(evidence)
  return label === 'pressure altitude (approx.)' ? 'Pressure altitude (approx.).' : `${label}.`
}

export function EvidenceLegend() {
  const window = useEvidenceWindow((s) => s.window)
  const setWindow = useEvidenceWindow((s) => s.setWindow)
  const { data, isPending, isError } = useCeilingEvidence({ enabled: true })

  let status: string
  if (isPending) {
    status = 'Loading ceiling evidence…'
  } else if (isError || data === undefined) {
    status = 'Ceiling evidence unavailable'
  } else {
    status = coverageLine(data)
  }

  return (
    <figure className="m-0 flex flex-col gap-2">
      <figcaption className="text-xs text-fg-muted">
        Manned aircraft seen no higher than 500 ft above the drone ceiling. Colour shows passes other than
        landing or departing traffic.
      </figcaption>
      <RadioGroup
        aria-label="Evidence time window"
        value={window}
        onChange={(value) => setWindow(value as EvidenceWindow)}
        className="flex flex-wrap gap-1"
      >
        {WINDOW_OPTIONS.map((option) => (
          <Radio
            key={option.id}
            value={option.id}
            className="cursor-pointer rounded-control border border-line px-2.5 py-1 text-xs text-fg-muted outline-none data-focus-visible:outline-2 data-focus-visible:outline-focus data-selected:border-accent data-selected:text-fg"
          >
            {option.label}
          </Radio>
        ))}
      </RadioGroup>
      <p className="m-0 text-xs text-fg-muted">7 d and 30 d run to the end of yesterday (UTC).</p>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {PASS_STEPS.map((step) => (
          <li key={step.label} className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="size-3.5 shrink-0 rounded-[3px] border"
              style={{
                borderColor: EVIDENCE_HEX,
                backgroundColor: `color-mix(in srgb, ${EVIDENCE_HEX} ${Math.min(100, Math.round(step.fillAlpha * 200))}%, transparent)`,
              }}
            />
            <span>{step.label}</span>
          </li>
        ))}
      </ul>
      <p role="status" className={isError ? 'm-0 text-xs text-danger' : 'm-0 text-xs text-fg-muted'}>
        {status}
      </p>
      <p className="m-0 text-xs text-fg-faint">{heightLegendLine(data)}</p>
    </figure>
  )
}

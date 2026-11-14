import type { CeilingEvidence } from '@common/ceilingEvidence.ts'

const count = new Intl.NumberFormat('en-US')

// Three states: all QNH, mixed window (with counts), or pressure only.
export function heightSourceLabel(
  evidence: Pick<CeilingEvidence, 'passesQnh' | 'passesPressure' | 'qnhIcao'>,
): string {
  const { passesQnh, passesPressure, qnhIcao } = evidence
  if (passesQnh > 0 && qnhIcao !== null && passesPressure === 0) {
    return `Heights corrected with QNH from ${qnhIcao}`
  }
  if (passesQnh > 0 && qnhIcao !== null) {
    const total = passesQnh + passesPressure
    return `${count.format(passesQnh)} of ${count.format(total)} passes corrected with QNH from ${qnhIcao}; the rest pressure altitude (approx.)`
  }
  return 'pressure altitude (approx.)'
}

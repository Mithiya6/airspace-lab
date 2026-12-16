import { describe, expect, it } from 'vitest'
import { heightSourceLabel } from './evidenceHeightSource.ts'

describe('heightSourceLabel', () => {
  it('covers all-QNH, mixed, and pressure-only windows', () => {
    expect(heightSourceLabel({ passesQnh: 6, passesPressure: 0, qnhIcao: 'KSFO' })).toBe(
      'Heights corrected with QNH from KSFO',
    )
    expect(heightSourceLabel({ passesQnh: 4, passesPressure: 2, qnhIcao: 'KSFO' })).toBe(
      '4 of 6 passes corrected with QNH from KSFO; the rest pressure altitude (approx.)',
    )
    expect(heightSourceLabel({ passesQnh: 0, passesPressure: 6, qnhIcao: null })).toBe(
      'pressure altitude (approx.)',
    )
  })

  it('keeps plural "passes" for one QNH pass and formats large counts', () => {
    expect(heightSourceLabel({ passesQnh: 1, passesPressure: 2, qnhIcao: 'KSFO' })).toBe(
      '1 of 3 passes corrected with QNH from KSFO; the rest pressure altitude (approx.)',
    )
    expect(heightSourceLabel({ passesQnh: 4_120, passesPressure: 314, qnhIcao: 'KSFO' })).toBe(
      '4,120 of 4,434 passes corrected with QNH from KSFO; the rest pressure altitude (approx.)',
    )
  })
})

import { describe, expect, it } from 'vitest'
import { rollupWriteStatements, totalsFromReads } from './rollupPlan.ts'

const cell = {
  cell_key: '-14685:4514',
  passes: 2,
  surface_passes: 1,
  aircraft: 1,
  lowest_agl_m: 12.5,
  last_seen: 1_700_000_000_000,
}

describe('rollupPlan', () => {
  it('turns a day of rows into upserts that replace the same day', () => {
    const totals = totalsFromReads(
      [cell],
      [{ passes_qnh: 2, passes_pressure: 0 }],
      [{ minutes: 1440 }],
      [{ icao: 'KSFO' }],
    )
    const again = totalsFromReads(
      [cell],
      [{ passes_qnh: 2, passes_pressure: 0 }],
      [{ minutes: 1440 }],
      [{ icao: 'KSFO' }],
    )
    const writes = rollupWriteStatements('2026-11-14', totals)
    expect(rollupWriteStatements('2026-11-14', again)).toEqual(writes)
    expect(writes[0]?.sql).toContain('ON CONFLICT(day) DO UPDATE')
    expect(writes[1]?.sql).toContain('ON CONFLICT(day, cell_key) DO UPDATE')
    expect(writes[1]?.params).toEqual(['2026-11-14', '-14685:4514', 2, 1, 1, 12.5, 1_700_000_000_000, 1440])
  })

  it('rejects a cell row that is not a count', () => {
    expect(() => totalsFromReads([{ ...cell, passes: 0 }], [{ passes_qnh: 0, passes_pressure: 0 }], [{ minutes: 0 }], [])).toThrow(
      /passes/,
    )
  })

  it('allows a day with collection and no low cells', () => {
    const totals = totalsFromReads([], [{ passes_qnh: 0, passes_pressure: 0 }], [{ minutes: 10 }], [])
    expect(totals.cells).toEqual([])
    expect(totals.minutes).toBe(10)
    expect(totals.qnhIcao).toBeNull()
    expect(rollupWriteStatements('2026-11-02', totals)).toHaveLength(1)
  })
})

import { describe, expect, it } from 'vitest'
import { rollupReadStatements, rollupWriteStatements, totalsFromReads } from '../server/evidence/rollupPlan.ts'
import { d1StatementRows, fullUtcDays, inlineSql } from './rollup-backfill.ts'

describe('rollup backfill', () => {
  it('keeps only finished UTC days, once each, in order', () => {
    expect(fullUtcDays(['2026-11-22', '2026-11-08', '2026-11-07', '2026-11-08', 'not-a-day'], '2026-11-22')).toEqual([
      '2026-11-07',
      '2026-11-08',
    ])
  })

  it('inlines bound values and refuses a quote', () => {
    expect(inlineSql('SELECT ? , ? , ?', [1, null, '2026-11-07'])).toBe('SELECT 1 , NULL , \'2026-11-07\'')
    expect(() => inlineSql('SELECT ?', ['O\'Hare'])).toThrow(/unsafe/)
    expect(() => inlineSql('SELECT ?', [])).toThrow(/missing a parameter/)
  })

  it('inlines the real roll-up statements', () => {
    for (const statement of rollupReadStatements(0, 86_400_000)) {
      expect(inlineSql(statement.sql, statement.params)).not.toContain('?')
    }
    const writes = rollupWriteStatements(
      '2026-11-07',
      totalsFromReads([], [{ passes_qnh: 0, passes_pressure: 0 }], [{ minutes: 1 }], []),
    )
    for (const statement of writes) expect(inlineSql(statement.sql, statement.params)).not.toContain('?')
  })

  it('reads each statement result from wrangler JSON', () => {
    const stdout = `npm warn\n[{"success":true,"results":[{"day":"2026-11-07"}]},{"success":true,"results":[]}]`
    expect(d1StatementRows(stdout)).toEqual([[{ day: '2026-11-07' }], []])
    expect(() => d1StatementRows('[{"success":false,"results":[]}]')).toThrow(/failed/)
  })
})

import { cellKey, cellKeyFromCorner, EVIDENCE_WINDOW_MS } from '@common/ceilingEvidence.ts'
import { describe, expect, it } from 'vitest'
import { FIXTURE_EVIDENCE_CORNER, FIXTURE_EVIDENCE_POINT, seedFixtureEvidence } from './fixtureEvidence.ts'
import { memoryStore } from './memoryStore.ts'

describe('seedFixtureEvidence', () => {
  it('records low passes in the San Carlos cell, inside the last 24 hours', async () => {
    const store = memoryStore()
    await seedFixtureEvidence(store)
    const now = Date.now()
    const result = await store.aggregate(now - EVIDENCE_WINDOW_MS, now)

    expect(cellKeyFromCorner(FIXTURE_EVIDENCE_CORNER)).toBe(cellKey(FIXTURE_EVIDENCE_POINT))
    expect(result.minutesCollected).toBe(1)
    expect(result.cells).toHaveLength(1)
    expect(result.cells[0]).toMatchObject({
      passes: 2,
      surfacePasses: 1,
      otherPasses: 1,
      nearAirport: 'KSQL',
    })
  })
})
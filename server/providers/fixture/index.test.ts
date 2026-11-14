import { TrafficSnapshot } from '@common/aircraft.ts'
import { COLLECT_MAX_MSL_M, toSightings } from '@common/ceilingEvidence.ts'
import { REGIONS } from '@common/regions.ts'
import { describe, expect, it } from 'vitest'
import { fixtureTrafficProvider } from './index.ts'

describe('fixtureTrafficProvider', () => {
  const bounds = REGIONS.sfbay.dataBounds

  it('filters its snapshot to the aircraft toSightings would keep', async () => {
    const full = await fixtureTrafficProvider.getSnapshot(bounds)
    const low = await fixtureTrafficProvider.getLowTraffic(bounds, COLLECT_MAX_MSL_M)
    const observedAt = 1_700_000_000_000

    expect(low.aircraft.map((aircraft) => aircraft.icao24)).toEqual(['a36659'])
    expect(toSightings(low, bounds, observedAt)).toEqual(toSightings(full, bounds, observedAt))
    expect(TrafficSnapshot.safeParse(low).success).toBe(true)
  })

  it('drops the fixture aircraft when the limit is below it or the bounds exclude it', async () => {
    const below = await fixtureTrafficProvider.getLowTraffic(bounds, 0)
    const outside = await fixtureTrafficProvider.getLowTraffic(
      [
        [0, 0],
        [1, 1],
      ],
      COLLECT_MAX_MSL_M,
    )

    expect(below.aircraft).toEqual([])
    expect(outside.aircraft).toEqual([])
  })
})

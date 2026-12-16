import type { LngLat } from '@common/geo.ts'
import { feetToMetres } from '@common/units.ts'
import type { EvidenceStore } from './types.ts'

export const FIXTURE_EVIDENCE_CORNER: LngLat = [-122.25835, 37.50834]
export const FIXTURE_EVIDENCE_POINT: LngLat = [-122.25418226, 37.51250615]

export async function seedFixtureEvidence(store: EvidenceStore): Promise<void> {
  const observedAt = Date.now() - 60_000
  const groundMslM = 3
  // San Carlos (KSQL): one surface pass (< 200 ft) and one other, so local/Cypress can see both.
  await store.upsertCells([
    {
      southWest: FIXTURE_EVIDENCE_CORNER,
      ceilingAglM: feetToMetres(50),
      groundMslM,
      nearAirport: 'KSQL',
    },
  ])
  await store.saveRun(
    {
      runAt: observedAt,
      ok: true,
      aircraft: 2,
      stored: 2,
      error: null,
      altimeterPa: null,
      altimeterIcao: null,
    },
    [
      {
        observedAt,
        icao24: 'abc123',
        position: FIXTURE_EVIDENCE_POINT,
        altitudeM: groundMslM + feetToMetres(80),
        altitudeQnhM: null,
      },
      {
        observedAt,
        icao24: 'abc124',
        position: FIXTURE_EVIDENCE_POINT,
        altitudeM: groundMslM + feetToMetres(250),
        altitudeQnhM: null,
      },
    ],
  )
}

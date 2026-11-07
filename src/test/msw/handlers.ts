import type { TrafficSnapshot } from '@common/aircraft.ts'
import type { AirspaceSnapshot } from '@common/airspace.ts'
import type { CeilingEvidence } from '@common/ceilingEvidence.ts'
import type { GroundElevation } from '@common/elevation.ts'
import type { HealthResponse } from '@common/health.ts'
import type { RestrictionSnapshot } from '@common/restrictions.ts'
import type { UasGrid } from '@common/uas.ts'
import { http, HttpResponse } from 'msw'

/** Default happy-path handlers. Override per test with server.use(...). */
export const handlers = [
  http.get('*/api/health', () =>
    HttpResponse.json<HealthResponse>({ status: 'ok', time: '2026-01-01T00:00:00.000Z' }),
  ),
  // Stamped at request time, so the default traffic is always fresh; tests of stale data override it.
  http.get('*/api/traffic', () =>
    HttpResponse.json<TrafficSnapshot>({
      time: new Date().toISOString(),
      source: 'fixture',
      aircraft: [
        {
          icao24: 'a36659',
          callsign: 'UPS948',
          onGround: false,
          position: [-122.21, 37.69],
          registration: 'N318UP',
          altitudeM: 7.6,
          typeCode: 'B763',
          groundSpeedMps: 68.3,
          trackDeg: 309.8,
          verticalRateMps: -2.9,
        },
      ],
    }),
  ),
  http.get('*/api/airspace', () =>
    HttpResponse.json<AirspaceSnapshot>({
      source: 'fixture',
      effective: null,
      zones: [
        {
          id: 'hwd-d',
          ident: 'HWD',
          name: 'HAYWARD CLASS D',
          airspaceClass: 'D',
          floor: { altitudeM: 0, reference: 'SFC' },
          ceiling: { altitudeM: 457.2, reference: 'MSL', inclusive: false },
          hours: 'part-time',
          polygon: [
            [
              [-122.19, 37.64],
              [-122.05, 37.64],
              [-122.05, 37.72],
              [-122.19, 37.64],
            ],
          ],
        },
      ],
    }),
  ),
  // One 100 ft cell over Hayward's Class D (the airspace handler above), effective 29 Oct 2026.
  http.get('*/api/uas-grid', () =>
    HttpResponse.json<UasGrid>({
      source: 'fixture',
      effective: '2026-10-29',
      cells: [{ southWest: [-122.075, 37.658], ceilingAglM: 30.48 }],
    }),
  ),
  // Oracle Park's stadium circle, as the FAA provider shapes it.
  http.get('*/api/restrictions', () =>
    HttpResponse.json<RestrictionSnapshot>({
      source: 'fixture',
      restrictions: [
        {
          id: 'stadium-oracle',
          kind: 'stadium',
          name: 'Oracle Park',
          floor: { reference: 'SFC' },
          ceiling: { reference: 'AGL', altitudeM: 914.4, inclusive: true },
          schedule: { type: 'event' },
          geometry: { type: 'circle', center: [-122.3897, 37.7784], radiusM: 5556 },
        },
      ],
    }),
  ),
  // The Bay Area's usual state: the feed answers, with nothing in the region.
  http.get('*/api/tfrs', () => HttpResponse.json<RestrictionSnapshot>({ source: 'fixture', restrictions: [] })),
  // A full day of collection and no low passes, so the legend has a coverage line before a test overrides it.
  http.get('*/api/ceiling-evidence', () => {
    const windowEnd = 1_700_000_000_000
    return HttpResponse.json<CeilingEvidence>({
      region: 'sfbay',
      windowStart: windowEnd - 24 * 60 * 60 * 1000,
      windowEnd,
      minutesExpected: 1440,
      minutesCollected: 1440,
      cells: [],
    })
  }),
  // Flat ground at 50 ft wherever asked.
  http.get('*/api/elevation', ({ request }) => {
    const url = new URL(request.url)
    return HttpResponse.json<GroundElevation>({
      source: 'fixture',
      position: [Number(url.searchParams.get('lng')), Number(url.searchParams.get('lat'))],
      groundMslM: 15.24,
    })
  }),
]

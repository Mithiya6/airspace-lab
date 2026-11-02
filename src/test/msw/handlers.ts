import type { TrafficSnapshot } from '@common/aircraft.ts'
import type { AirspaceSnapshot } from '@common/airspace.ts'
import type { HealthResponse } from '@common/health.ts'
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
]

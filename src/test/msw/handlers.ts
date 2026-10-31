import type { TrafficSnapshot } from '@common/aircraft.ts'
import type { HealthResponse } from '@common/health.ts'
import { http, HttpResponse } from 'msw'

/** Default happy-path handlers. Override per test with server.use(...). */
export const handlers = [
  http.get('*/api/health', () =>
    HttpResponse.json<HealthResponse>({ status: 'ok', time: '2026-01-01T00:00:00.000Z' }),
  ),
  http.get('*/api/traffic', () =>
    HttpResponse.json<TrafficSnapshot>({
      time: '2026-01-01T00:00:00.000Z',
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
]

import type { TrafficSnapshot } from '@common/aircraft.ts'
import type { AirportSnapshot } from '@common/airports.ts'
import type { AirspaceSnapshot } from '@common/airspace.ts'
import type { CeilingEvidence } from '@common/ceilingEvidence.ts'
import type { GroundElevation } from '@common/elevation.ts'
import type { HealthResponse } from '@common/health.ts'
import type { RestrictionSnapshot } from '@common/restrictions.ts'
import type { UasGrid } from '@common/uas.ts'
import type { WeatherSnapshot } from '@common/weather.ts'
import { http, HttpResponse } from 'msw'

export const handlers = [
  http.get('*/api/health', () =>
    HttpResponse.json<HealthResponse>({ status: 'ok', time: '2026-01-01T00:00:00.000Z' }),
  ),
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
  http.get('*/api/airports', () =>
    HttpResponse.json<AirportSnapshot>({
      fetchedAt: '2026-11-10T18:00:00Z',
      airports: [
        {
          id: 'SFO',
          ident: 'SFO',
          icao: 'KSFO',
          name: 'San Francisco Intl',
          kind: 'airport',
          privateUse: false,
          military: false,
          operational: true,
          position: [-122.37543, 37.61881],
          elevationM: 3.99288,
          city: 'SAN FRANCISCO',
        },
        {
          id: 'JMC',
          ident: 'JMC',
          icao: 'KJMC',
          name: 'Commodore Center',
          kind: 'heliport',
          privateUse: true,
          military: false,
          operational: true,
          position: [-122.512891, 37.878561],
          elevationM: 0.6096,
          city: 'SAUSALITO',
        },
      ],
    }),
  ),
  http.get('*/api/weather', () =>
    HttpResponse.json<WeatherSnapshot>({
      fetchedAt: '2026-11-12T07:37:00Z',
      metars: [
        {
          icao: 'KSFO',
          observedAt: '2026-11-12T06:56:00.000Z',
          position: [-122.3656, 37.6196],
          windDirDeg: 0,
          windSpeedMs: 0,
          windGustMs: null,
          visibilityM: 16093.44,
          visibilityAtLeast: true,
          altimeterPa: 101330,
          temperatureC: 15,
          dewpointC: 10.6,
          clouds: [],
          verticalVisibilityM: null,
          weather: null,
          flightCategory: 'VFR',
          raw: 'METAR KSFO 120656Z 00000KT 10SM CLR 15/11 A2992 RMK AO2 SLP131 T01500106',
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
  http.get('*/api/uas-grid', () =>
    HttpResponse.json<UasGrid>({
      source: 'fixture',
      effective: '2026-10-29',
      cells: [{ southWest: [-122.075, 37.658], ceilingAglM: 30.48 }],
    }),
  ),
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
  http.get('*/api/tfrs', () => HttpResponse.json<RestrictionSnapshot>({ source: 'fixture', restrictions: [] })),
  http.get('*/api/ceiling-evidence', () => {
    const windowEnd = 1_700_000_000_000
    return HttpResponse.json<CeilingEvidence>({
      region: 'sfbay',
      window: '24h',
      windowStart: windowEnd - 24 * 60 * 60 * 1000,
      windowEnd,
      minutesExpected: 1440,
      minutesCollected: 1440,
      passesQnh: 0,
      passesPressure: 0,
      qnhIcao: null,
      cells: [],
    })
  }),
  http.get('*/api/elevation', ({ request }) => {
    const url = new URL(request.url)
    return HttpResponse.json<GroundElevation>({
      source: 'fixture',
      position: [Number(url.searchParams.get('lng')), Number(url.searchParams.get('lat'))],
      groundMslM: 15.24,
    })
  }),
]

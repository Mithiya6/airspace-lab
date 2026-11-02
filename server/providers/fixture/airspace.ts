import { AirspaceSnapshot } from '@common/airspace.ts'
import { feetToMetres } from '@common/units.ts'
import type { AirspaceProvider } from '../AirspaceProvider.ts'

const SURFACE = { altitudeM: 0, reference: 'SFC' } as const

function msl(feet: number) {
  return { altitudeM: feetToMetres(feet), reference: 'MSL' } as const
}

// Simplified from the FAA Class Airspace layer (public use), cycle effective 29 Oct 2026.
const ZONES = [
  {
    id: 'fixture-sfo-b-surface',
    ident: 'SFO',
    name: 'SAN FRANCISCO CLASS B',
    airspaceClass: 'B',
    floor: SURFACE,
    ceiling: { ...msl(10_000), inclusive: true },
    hours: 'continuous',
    polygon: [
      [
        [-122.247, 37.565], [-122.257, 37.55], [-122.282, 37.561], [-122.372, 37.548], [-122.427, 37.603],
        [-122.426, 37.612], [-122.495, 37.641], [-122.496, 37.686], [-122.451, 37.719], [-122.401, 37.734],
        [-122.345, 37.734], [-122.279, 37.711], [-122.237, 37.673], [-122.235, 37.592], [-122.247, 37.565],
      ],
    ],
  },
  {
    id: 'fixture-sfo-b-1500',
    ident: 'SFO',
    name: 'SAN FRANCISCO CLASS B',
    airspaceClass: 'B',
    floor: msl(1500),
    ceiling: { ...msl(10_000), inclusive: true },
    hours: 'continuous',
    polygon: [
      [
        [-122.204, 37.547], [-122.219, 37.525], [-122.257, 37.55], [-122.235, 37.592], [-122.187, 37.586],
        [-122.204, 37.547],
      ],
    ],
  },
  {
    id: 'fixture-oak-c-surface',
    ident: 'OAK',
    name: 'METROPOLITAN OAKLAND AIRPORT CLASS C',
    airspaceClass: 'C',
    floor: SURFACE,
    ceiling: { ...msl(4000), inclusive: true },
    hours: 'continuous',
    polygon: [
      [
        [-122.218, 37.638], [-122.236, 37.639], [-122.237, 37.673], [-122.279, 37.711], [-122.325, 37.73],
        [-122.316, 37.757], [-122.295, 37.781], [-122.265, 37.797], [-122.231, 37.804], [-122.19, 37.801],
        [-122.153, 37.785], [-122.128, 37.76], [-122.116, 37.727], [-122.121, 37.695], [-122.142, 37.666],
        [-122.176, 37.646], [-122.218, 37.638],
      ],
    ],
  },
  {
    id: 'fixture-hwd-d-surface',
    ident: 'HWD',
    name: 'HAYWARD CLASS D',
    airspaceClass: 'D',
    floor: SURFACE,
    ceiling: { ...msl(1500), inclusive: false },
    hours: 'part-time',
    polygon: [
      [
        [-122.192, 37.641], [-122.163, 37.652], [-122.138, 37.67], [-122.123, 37.692], [-122.116, 37.717],
        [-122.072, 37.702], [-122.049, 37.667], [-122.05, 37.646], [-122.061, 37.626], [-122.08, 37.611],
        [-122.105, 37.602], [-122.132, 37.601], [-122.158, 37.608], [-122.179, 37.622], [-122.192, 37.641],
      ],
    ],
  },
]

// Ignores the requested bounds: the sample is Bay Area only, like the traffic fixture.
export const fixtureAirspaceProvider: AirspaceProvider = {
  async getSnapshot() {
    return AirspaceSnapshot.parse({ source: 'fixture', effective: null, zones: ZONES })
  },
}

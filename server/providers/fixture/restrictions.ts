import { RestrictionSnapshot } from '@common/restrictions.ts'
import { feetToMetres, nauticalMilesToMetres } from '@common/units.ts'
import type { RestrictionProvider } from '../RestrictionProvider.ts'

// Real features from the FAA Stadiums, Part-Time National Security and Special Use Airspace layers (public
// use), fetched 3 Nov 2026: one of each kind, in the shape the FAA provider produces.
const RESTRICTIONS = [
  {
    id: 'stadium-27ED65A8-DF97-42B0-ACA1-064E6AF30D36',
    kind: 'stadium',
    name: 'Oracle Park',
    floor: { reference: 'SFC' },
    ceiling: { reference: 'AGL', altitudeM: feetToMetres(3000), inclusive: true },
    schedule: { type: 'event' },
    geometry: { type: 'circle', center: [-122.3897, 37.7784], radiusM: nauticalMilesToMetres(3) },
  },
  {
    id: 'security-20180406-DOD-Military Ocean Terminal Concord 2',
    kind: 'security',
    name: 'Military Ocean Terminal Concord 2',
    floor: { reference: 'SFC' },
    ceiling: { reference: 'AGL', altitudeM: feetToMetres(400), inclusive: true },
    schedule: { type: 'part-time', text: null },
    geometry: {
      type: 'polygon',
      polygon: [
        [
          [-122.05766, 38.08223], [-122.05892, 38.08022], [-122.06015, 38.08114], [-122.06317, 38.08097],
          [-122.0631, 38.08161], [-122.06034, 38.08232], [-122.05766, 38.08223],
        ],
      ],
    },
  },
  {
    id: 'sua-9112F50D-BD03-4E4A-AE4A-5797A03AA390',
    kind: 'sua',
    suaType: 'R',
    name: 'R-2531',
    floor: { reference: 'SFC' },
    ceiling: { reference: 'MSL', altitudeM: feetToMetres(4000), inclusive: false },
    schedule: { type: 'part-time', text: '1000 - 2050, MON - FRI; SAT - SUN, BY NOTAM 24 HOURS IN ADVANCE' },
    geometry: {
      type: 'polygon',
      polygon: [
        [
          [-121.5089, 37.65778], [-121.51918, 37.64723], [-121.56862, 37.65084], [-121.56279, 37.67612],
          [-121.52585, 37.67917], [-121.5089, 37.65778],
        ],
      ],
    },
  },
]

// Ignores the requested bounds, like the other fixtures: the sample is Bay Area only.
export const fixtureRestrictionProvider: RestrictionProvider = {
  async getRestrictions() {
    return RestrictionSnapshot.parse({ source: 'fixture', restrictions: RESTRICTIONS })
  },
}

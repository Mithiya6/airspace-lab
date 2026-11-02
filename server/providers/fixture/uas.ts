import { UasGrid } from '@common/uas.ts'
import { feetToMetres } from '@common/units.ts'
import type { UasGridProvider } from '../UasGridProvider.ts'

// Real cells from the FAA UAS Facility Map (public use), cycle effective 29 Oct 2026: the one over SFO's
// runways, where LAANC cannot auto-approve, and four around San Carlos from 50 ft up to the 400 ft ceiling.
const CELLS = [
  { southWest: [-122.37502, 37.61667], ceilingAglM: 0 },
  { southWest: [-122.25835, 37.50834], ceilingAglM: feetToMetres(50) },
  { southWest: [-122.26668, 37.51667], ceilingAglM: feetToMetres(100) },
  { southWest: [-122.24168, 37.49167], ceilingAglM: feetToMetres(200) },
  { southWest: [-122.25002, 37.45834], ceilingAglM: feetToMetres(400) },
]

// Ignores the requested bounds, like the other fixtures: the sample is Bay Area only.
export const fixtureUasGridProvider: UasGridProvider = {
  async getGrid() {
    return UasGrid.parse({ source: 'fixture', effective: '2026-10-29', cells: CELLS })
  },
}

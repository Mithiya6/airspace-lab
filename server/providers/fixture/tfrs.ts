import { RestrictionSnapshot } from '@common/restrictions.ts'
import type { RestrictionProvider } from '../RestrictionProvider.ts'

// The real state of the feed for the Bay Area on 3 Nov 2026: 52 TFRs nationwide, none in the region.
export const fixtureTfrProvider: RestrictionProvider = {
  async getRestrictions() {
    return RestrictionSnapshot.parse({ source: 'fixture', restrictions: [] })
  },
}

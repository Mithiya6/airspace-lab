import { RestrictionSnapshot } from '@common/restrictions.ts'
import type { RestrictionProvider } from '../RestrictionProvider.ts'

export const fixtureTfrProvider: RestrictionProvider = {
  async getRestrictions() {
    return RestrictionSnapshot.parse({ source: 'fixture', restrictions: [] })
  },
}

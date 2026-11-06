import type { Bounds } from '@common/geo.ts'
import type { RestrictionSnapshot } from '@common/restrictions.ts'

export type RestrictionProvider = {
  getRestrictions(bounds: Bounds): Promise<RestrictionSnapshot>
}

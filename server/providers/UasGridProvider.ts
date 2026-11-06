import type { Bounds } from '@common/geo.ts'
import type { UasGrid } from '@common/uas.ts'

export type UasGridProvider = {
  getGrid(bounds: Bounds): Promise<UasGrid>
}

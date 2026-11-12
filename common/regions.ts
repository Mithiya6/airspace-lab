import type { Bounds } from './geo.ts'

export const REGION_IDS = ['sfbay'] as const

export type RegionId = (typeof REGION_IDS)[number]

export type Region = {
  id: RegionId
  name: string
  dataBounds: Bounds
}

export const REGIONS = {
  sfbay: {
    id: 'sfbay',
    name: 'SF Bay Area',
    dataBounds: [
      [-123.2, 36.9],
      [-121.4, 38.4],
    ],
  },
} satisfies Record<RegionId, Region>

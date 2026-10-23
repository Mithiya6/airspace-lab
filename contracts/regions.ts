import type { Bounds } from './geo.ts'

/**
 * Regions the app supports. Definitions live in code (typed, reviewed, versioned);
 * env files only choose WHICH region to use (VITE_DEFAULT_REGION / REGION).
 * Shared by client and server so both scope data to the same area.
 */
export const REGION_IDS = ['sfbay'] as const

export type RegionId = (typeof REGION_IDS)[number]

export type Region = {
  id: RegionId
  name: string
  /** Area we fetch and draw data for. The map camera itself is not limited to it. */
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

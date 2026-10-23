import { REGIONS, type Region } from '@contracts/regions.ts'
import { env } from './env.ts'

/** The region chosen by VITE_DEFAULT_REGION (validated in env.ts). */
export const activeRegion: Region = REGIONS[env.VITE_DEFAULT_REGION]

import { REGIONS, type Region } from '@common/regions.ts'
import { env } from './env.ts'

export const activeRegion: Region = REGIONS[env.VITE_DEFAULT_REGION]

import { REGION_IDS } from '@common/regions.ts'
import { z } from 'zod'

const EnvSchema = z.object({
  MODE: z.string(),
  DEV: z.boolean(),
  VITE_DEFAULT_REGION: z.enum(REGION_IDS).default('sfbay'),
})

export type ClientEnv = z.infer<typeof EnvSchema>

export function parseClientEnv(source: Record<string, unknown>): ClientEnv {
  const result = EnvSchema.safeParse(source)
  if (!result.success) {
    throw new Error(`Invalid client environment:\n${z.prettifyError(result.error)}`)
  }
  return result.data
}

export const env = parseClientEnv(import.meta.env)

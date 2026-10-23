import { REGION_IDS } from '@contracts/regions.ts'
import { z } from 'zod'

/**
 * Client configuration, read from import.meta.env.
 *
 * Everything here is PUBLIC: Vite inlines VITE_* variables into the bundle.
 * Secrets belong in server/env.ts. Add new VITE_* keys to this schema and to .env.example.
 */
const EnvSchema = z.object({
  MODE: z.string(),
  DEV: z.boolean(),
  /** Which region the dashboard opens on. Must be a known region id. */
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

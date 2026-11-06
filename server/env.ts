import { z } from 'zod'

/**
 * Server-only configuration. Secrets live here and never reach the browser —
 * anything prefixed VITE_ is bundled into the client, so never put secrets there.
 */
const EnvSchema = z.object({
  BFF_PORT: z.coerce.number().int().min(1).max(65535).default(8787),
  TRAFFIC_PROVIDER: z.enum(['adsblol', 'fixture']).default('adsblol'),
  AIRSPACE_PROVIDER: z.enum(['faa', 'fixture']).default('faa'),
})

export type ServerEnv = z.infer<typeof EnvSchema>

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const result = EnvSchema.safeParse(source)
  if (!result.success) {
    // Fail fast at startup with every problem listed, rather than at first use.
    throw new Error(`Invalid server environment:\n${z.prettifyError(result.error)}`)
  }
  return result.data
}

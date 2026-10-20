import { z } from 'zod'

/** GET /api/health — liveness probe for the BFF. */
export const HealthResponse = z.object({
  status: z.literal('ok'),
  /** Server time as an ISO 8601 string. */
  time: z.iso.datetime(),
})

export type HealthResponse = z.infer<typeof HealthResponse>

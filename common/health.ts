import { z } from 'zod'

/** GET /api/health — liveness probe for the BFF. */
export const HealthResponse = z.object({
  status: z.literal('ok'),
  time: z.iso.datetime(),
})

export type HealthResponse = z.infer<typeof HealthResponse>

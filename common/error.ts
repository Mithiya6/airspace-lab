import { z } from 'zod'

/** Error body returned by every /api endpoint on a non-2xx response. */
export const ApiError = z.object({
  error: z.object({
    /** Stable, machine-readable code, e.g. "not_found". */
    code: z.string(),
    /** Human-readable message; safe to show, never contains secrets. */
    message: z.string(),
  }),
})

export type ApiError = z.infer<typeof ApiError>

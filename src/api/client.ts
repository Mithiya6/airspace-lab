import { ApiError } from '@contracts/error.ts'
import type { z } from 'zod'

/** Thrown for any failed call to our BFF: HTTP error or a body that breaks the contract. */
export class ApiRequestError extends Error {
  override readonly name = 'ApiRequestError'
  readonly status: number
  /** Stable code from the ApiError body ("not_found"), or our own ("http_error", "invalid_response"). */
  readonly code: string

  constructor(message: string, status: number, code: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

/**
 * Calls our own BFF (same-origin /api) and validates the response with a zod schema.
 * Every client API function goes through here, so errors and validation are handled once.
 */
export async function apiFetch<Schema extends z.ZodType>(
  path: `/api/${string}`,
  schema: Schema,
  init?: RequestInit,
): Promise<z.output<Schema>> {
  const res = await fetch(path, init)
  // A failed response may have no JSON body at all (e.g. a proxy 502).
  const body: unknown = await res.json().catch(() => null)

  if (!res.ok) {
    const apiError = ApiError.safeParse(body)
    throw apiError.success
      ? new ApiRequestError(apiError.data.error.message, res.status, apiError.data.error.code)
      : new ApiRequestError(`HTTP ${res.status} from ${path}`, res.status, 'http_error')
  }

  const result = schema.safeParse(body)
  if (!result.success) {
    throw new ApiRequestError(`Response from ${path} does not match its contract`, res.status, 'invalid_response')
  }
  return result.data
}

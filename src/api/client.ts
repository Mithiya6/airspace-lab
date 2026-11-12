import { ApiError } from '@common/error.ts'
import type { z } from 'zod'

export class ApiRequestError extends Error {
  override readonly name = 'ApiRequestError'
  readonly status: number
  readonly code: string

  constructor(message: string, status: number, code: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

export async function apiFetch<Schema extends z.ZodType>(
  path: `/api/${string}`,
  schema: Schema,
  init?: RequestInit,
): Promise<z.output<Schema>> {
  const res = await fetch(path, init)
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

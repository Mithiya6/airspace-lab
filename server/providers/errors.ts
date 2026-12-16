export type UpstreamErrorOptions = ErrorOptions & {
  status?: number
  retryAfterSec?: number
  retryable?: boolean
}

export class UpstreamError extends Error {
  override readonly name = 'UpstreamError'
  readonly status?: number
  readonly retryAfterSec?: number
  readonly retryable?: boolean

  constructor(message: string, options?: UpstreamErrorOptions) {
    const { status, retryAfterSec, retryable, ...errorOptions } = options ?? {}
    super(message, errorOptions)
    if (status !== undefined) this.status = status
    if (retryAfterSec !== undefined) this.retryAfterSec = retryAfterSec
    if (retryable !== undefined) this.retryable = retryable
  }
}

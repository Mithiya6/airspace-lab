export type UpstreamErrorOptions = ErrorOptions & {
  status?: number
  retryAfterSec?: number
}

export class UpstreamError extends Error {
  override readonly name = 'UpstreamError'
  readonly status?: number
  readonly retryAfterSec?: number

  constructor(message: string, options?: UpstreamErrorOptions) {
    const { status, retryAfterSec, ...errorOptions } = options ?? {}
    super(message, errorOptions)
    if (status !== undefined) this.status = status
    if (retryAfterSec !== undefined) this.retryAfterSec = retryAfterSec
  }
}

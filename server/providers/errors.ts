/** An external data source failed, timed out or sent something we could not use. The API answers 502. */
export class UpstreamError extends Error {
  override readonly name = 'UpstreamError'
}

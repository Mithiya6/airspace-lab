import { describe, expect, it, vi } from 'vitest'
import { UpstreamError } from '../errors.ts'
import { createOpenMeteoElevationProvider, elevationQueryUrl } from './index.ts'

function answering(...responses: Response[]) {
  const fetch = vi.fn<typeof globalThis.fetch>()
  for (const response of responses) fetch.mockResolvedValueOnce(response)
  return fetch
}

describe('elevationQueryUrl', () => {
  it('asks for the point on the 0.001° grid, latitude and longitude by name', () => {
    const url = new URL(elevationQueryUrl([-121.9142, 37.8817]))
    expect(url.searchParams.get('latitude')).toBe('37.882')
    expect(url.searchParams.get('longitude')).toBe('-121.914')
  })
})

describe('createOpenMeteoElevationProvider', () => {
  it('returns the ground in metres above sea level at the rounded point', async () => {
    // Mount Diablo, as the service reports it.
    const provider = createOpenMeteoElevationProvider({ fetch: answering(Response.json({ elevation: [1135] })) })
    const result = await provider.getElevation([-121.91423, 37.88171])

    expect(result).toEqual({ source: 'open-meteo', position: [-121.914, 37.882], groundMslM: 1135 })
  })

  it('reads a point below sea level as sea level', async () => {
    const provider = createOpenMeteoElevationProvider({ fetch: answering(Response.json({ elevation: [-3] })) })
    expect((await provider.getElevation([-121.6, 38.05])).groundMslM).toBe(0)
  })

  it('answers clicks about 100 m apart from one upstream call', async () => {
    const fetch = answering(Response.json({ elevation: [20] }))
    const provider = createOpenMeteoElevationProvider({ fetch })

    await provider.getElevation([-122.0921, 37.6538])
    await provider.getElevation([-122.0919, 37.6541])
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['the service’s 400 error', Response.json({ error: true, reason: 'Invalid value' }, { status: 400 })],
    ['an empty elevation list', Response.json({ elevation: [] })],
    ['an unexpected shape', Response.json({ hello: 'world' })],
  ])('throws UpstreamError on %s', async (_label, response) => {
    const provider = createOpenMeteoElevationProvider({ fetch: answering(response) })
    await expect(provider.getElevation([-122.3, 37.7])).rejects.toBeInstanceOf(UpstreamError)
  })
})

import type { Bounds } from '@common/geo.ts'
import { describe, expect, it, vi } from 'vitest'
import { UpstreamError } from '../errors.ts'
import { createFaaUasGridProvider, uasGridQueryUrl } from './index.ts'

const BAY_AREA: Bounds = [
  [-123.2, 36.9],
  [-121.4, 38.4],
]

const cell = (latitude: number) => ({
  attributes: { CEILING: 100, UNIT: 'Feet', MAP_EFF: '10/29/2026', LATITUDE: latitude, LONGITUDE: -122.25418226 },
})

function pages(...bodies: unknown[]) {
  const fetch = vi.fn<typeof globalThis.fetch>()
  for (const body of bodies) fetch.mockResolvedValueOnce(Response.json(body))
  return fetch
}

describe('uasGridQueryUrl', () => {
  it('asks for attributes only, in a stable order, one page at a time', () => {
    const url = new URL(uasGridQueryUrl(BAY_AREA, 2000))

    expect(url.searchParams.get('returnGeometry')).toBe('false')
    expect(url.searchParams.get('orderByFields')).toBe('OBJECTID')
    expect(url.searchParams.get('resultOffset')).toBe('2000')
    expect(url.searchParams.get('outFields')).toContain('LATITUDE')
  })
})

describe('createFaaUasGridProvider', () => {
  it('pages until the FAA says there is nothing more, then returns one grid', async () => {
    const fetch = pages(
      { features: [cell(37.5125)], exceededTransferLimit: true },
      { features: [cell(37.5208)] },
    )
    const grid = await createFaaUasGridProvider({ fetch }).getGrid(BAY_AREA)

    expect(fetch).toHaveBeenCalledTimes(2)
    expect(new URL(String(fetch.mock.calls[1]?.[0])).searchParams.get('resultOffset')).toBe('2000')
    expect(grid).toMatchObject({ source: 'faa', effective: '2026-10-29' })
    expect(grid.cells).toHaveLength(2)
  })

  it('reuses one fetch of the grid for a day', async () => {
    let time = 0
    const fetch = vi.fn<typeof globalThis.fetch>(async () => Response.json({ features: [cell(37.5125)] }))
    const provider = createFaaUasGridProvider({ fetch, now: () => time })

    await provider.getGrid(BAY_AREA)
    time = 23 * 60 * 60 * 1000
    await provider.getGrid(BAY_AREA)
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('stops after ten pages instead of paging forever', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async () => Response.json({ features: [cell(37.5)], exceededTransferLimit: true }))

    await expect(createFaaUasGridProvider({ fetch }).getGrid(BAY_AREA)).rejects.toBeInstanceOf(UpstreamError)
    expect(fetch).toHaveBeenCalledTimes(10)
  })

  it.each([
    ['an ArcGIS error sent with status 200', { error: { code: 400, message: '' } }],
    ['an unexpected shape', { hello: 'world' }],
  ])('throws UpstreamError on %s', async (_label, body) => {
    await expect(createFaaUasGridProvider({ fetch: pages(body) }).getGrid(BAY_AREA)).rejects.toBeInstanceOf(UpstreamError)
  })
})
